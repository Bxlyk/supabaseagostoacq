/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, setup, state, ids } = require("./harness.cjs");

const backoffice = load("lib/actions/backoffice.ts");
const billing = load("lib/actions/billing.ts");

const job = { title: "Picker", jobType: "Temp", openings: 2, payMin: 18, payMax: 22, payPeriod: "hour" };
const future = new Date(Date.now() + 86_400_000).toISOString();

test("back-office actions refuse seekers and employers", async () => {
  for (const role of ["seeker", "client", null]) {
    const db = setup(role);
    const results = await Promise.all([
      backoffice.createStaffJobOrder({ ...job, clientId: ids.client }),
      backoffice.submitCandidate(ids.a, "note"),
      backoffice.scheduleStaffInterview(ids.a, { scheduledAt: future, durationMinutes: 30, format: "phone" }),
      backoffice.startConversation(ids.seeker, "hi"),
      backoffice.deleteTask(ids.a),
      billing.createInvoice({ clientId: ids.client, description: "x", dueDate: "2027-01-01", lines: [] }),
      billing.setTimesheetDecision(ids.a, "approve"),
    ]);
    for (const r of results) assert.equal(r.ok, false);
    assert.equal(db.calls.length, 0);
  }
});

test("staff job orders inherit the employer's recruiter", async () => {
  const db = setup("staff", {
    tables: {
      profiles: [{ id: ids.client, role: "client" }],
      client_profiles: [{ id: ids.client, assigned_staff_id: ids.staff }],
      job_orders: [{ id: ids.a }],
    },
  });
  const r = await backoffice.createStaffJobOrder({ ...job, clientId: ids.client });
  assert.deepEqual(r, { ok: true, data: { jobOrderId: ids.a, matches: 0 } });
  const insert = db.calls.find((c) => c.op === "insert");
  assert.equal(insert.payload.assigned_staff_id, ids.staff);
  assert.equal(insert.payload.status, "received");
});

test("staff job orders need an employer and valid pay", async () => {
  setup("staff", { tables: { profiles: [{ id: ids.seeker, role: "seeker" }] } });
  assert.equal((await backoffice.createStaffJobOrder({ ...job, clientId: ids.seeker })).error, "Pick an employer.");
  assert.match((await backoffice.createStaffJobOrder({ ...job, clientId: ids.client, payMin: 30 })).error, /Minimum pay/);
  assert.match((await backoffice.createStaffJobOrder({ ...job, clientId: ids.client, payMin: Infinity })).error, /positive/);
});

test("editing a job order cannot drop below filled openings", async () => {
  setup("staff", { tables: { job_orders: [{ id: ids.a, openings_filled: 3 }] } });
  assert.match((await backoffice.updateStaffJobOrder(ids.a, job)).error, /already filled/);
});

test("cancelling a job order needs a reason and an open order", async () => {
  setup("staff", { tables: { job_orders: [{ id: ids.a, status: "filled" }] } });
  assert.match((await backoffice.cancelStaffJobOrder(ids.a, " ")).error, /reason/);
  assert.match((await backoffice.cancelStaffJobOrder(ids.a, "Budget")).error, /open job orders/);
});

test("submitCandidate passes the recruiter note", async () => {
  const db = setup("staff", { rpcs: { staff_submit_candidate: ids.b } });
  const r = await backoffice.submitCandidate(ids.a, "  Reliable  ");
  assert.deepEqual(r, { ok: true, data: { reviewId: ids.b } });
  assert.deepEqual(db.calls[0].args, { p_application_id: ids.a, p_recruiter_note: "Reliable" });
  assert.equal((await backoffice.submitCandidate("nope")).ok, false);
});

test("withdrawing only touches pending reviews", async () => {
  setup("staff", { tables: { candidate_reviews: [{ id: ids.a, decision: "yes" }] } });
  assert.equal((await backoffice.withdrawReview(ids.a)).ok, false);
});

test("adding a candidate links the existing match", async () => {
  const db = setup("staff", {
    tables: {
      job_orders: [{ id: ids.a, title: "Picker", client_id: ids.client, location: null, description: null, status: "sourcing" }],
      profiles: [{ id: ids.seeker, role: "seeker" }],
      job_matches: [{ id: ids.b, job_order_id: ids.a, seeker_id: ids.seeker }],
      client_profiles: [{ id: ids.client, company_name: "Acme" }],
      applications: [{ id: ids.c }],
    },
  });
  const r = await backoffice.addCandidateToJobOrder(ids.a, ids.seeker);
  assert.equal(r.ok, true);
  const insert = db.calls.find((c) => c.op === "insert");
  assert.equal(insert.payload.job_match_id, ids.b);
  assert.equal(insert.payload.company, "Acme");
});

test("interviews validate format and video links and keep notes", async () => {
  const db = setup("staff", { tables: { applications: [{ id: ids.a, seeker_id: ids.seeker }], interviews: [{ id: ids.b, status: "scheduled" }] } });
  assert.match((await backoffice.scheduleStaffInterview(ids.a, { scheduledAt: future, durationMinutes: 30, format: "video", locationOrLink: "zoom" })).error, /https/);
  assert.equal((await backoffice.scheduleStaffInterview(ids.a, { scheduledAt: future, durationMinutes: 600, format: "phone" })).ok, false);
  const r = await backoffice.scheduleStaffInterview(ids.a, { scheduledAt: future, durationMinutes: 45, format: "onsite", locationOrLink: "Lobby", notes: "Bring ID" });
  assert.equal(r.ok, true);
  assert.equal(db.calls.find((c) => c.op === "insert").payload.notes, "Bring ID");
  await backoffice.updateInterview(ids.b, { scheduledAt: future, durationMinutes: 30, format: "phone" });
  assert.equal("notes" in db.calls.find((c) => c.op === "update").payload, false);
});

test("startConversation opens the thread and sends the message", async () => {
  const db = setup("staff", { rpcs: { staff_ensure_thread: ids.c } });
  const r = await backoffice.startConversation(ids.seeker, "Hello");
  assert.deepEqual(r, { ok: true, data: { threadId: ids.c } });
  assert.deepEqual(db.calls.find((c) => c.table === "messages").payload, { thread_id: ids.c, sender_id: ids.staff, body: "Hello" });
});

test("updateTask validates and refuses empty patches", async () => {
  const db = setup("staff", { tables: { tasks: [{ id: ids.a }] } });
  assert.equal((await backoffice.updateTask(ids.a, {})).ok, false);
  assert.equal((await backoffice.updateTask(ids.a, { dueDate: "2027-02-30" })).ok, false);
  assert.equal((await backoffice.updateTask(ids.a, { assignedTo: null, priority: "high" })).ok, true);
  assert.deepEqual(db.calls[0].payload, { assigned_to: null, priority: "high" });
});

test("invoices total their lines and start as drafts", async () => {
  const db = setup("staff", { tables: { invoices: [{ id: ids.a, invoice_number: "INV-0001" }] } });
  const r = await billing.createInvoice({
    clientId: ids.client,
    description: "Consulting",
    dueDate: "2027-01-31",
    lines: [{ description: "Hours", quantity: 3, unitPrice: 33.33 }, { description: "Fee", quantity: 1, unitPrice: 100, candidateCode: "C-1001" }],
  });
  assert.equal(r.ok, true);
  const row = db.calls[0].payload;
  assert.equal(row.amount, 199.99);
  assert.equal(row.status, "draft");
  assert.equal(row.invoice_number, "");
  assert.equal(row.line_items[1].candidate_code, "C-1001");
  assert.equal((await billing.createInvoice({ clientId: ids.client, invoiceType: "timesheet", description: "x", dueDate: "2027-01-31", lines: [{ description: "a", quantity: 1, unitPrice: 1 }] })).ok, false);
});

test("timesheet invoices keep their lines when edited", async () => {
  const db = setup("staff", { tables: { invoices: [{ id: ids.a, status: "draft", invoice_type: "timesheet" }] } });
  assert.equal((await billing.updateInvoice(ids.a, { description: "Weekly", dueDate: "2027-01-31", lines: [] })).ok, true);
  assert.deepEqual(db.calls.find((c) => c.op === "update").payload, { description: "Weekly", due_date: "2027-01-31" });
});

test("only admins mark invoices paid", async () => {
  setup("staff", { tables: { invoices: [{ id: ids.a, status: "sent" }] } });
  assert.equal((await billing.setInvoiceStatus(ids.a, "paid")).ok, false);
  assert.equal((await billing.setInvoiceStatus(ids.a, "overdue")).ok, true);
  assert.equal((await billing.setInvoiceStatus(ids.a, "toString")).ok, false);
  const db = setup("admin", { tables: { invoices: [{ id: ids.a, status: "sent" }] } });
  assert.equal((await billing.setInvoiceStatus(ids.a, "paid")).ok, true);
  assert.ok(db.calls[0].payload.paid_at);
});

test("rejecting a timesheet needs a note", async () => {
  setup("staff", { tables: { timesheets: [{ id: ids.a, status: "submitted" }] } });
  assert.equal((await billing.setTimesheetDecision(ids.a, "reject")).ok, false);
  assert.equal((await billing.setTimesheetDecision(ids.a, "reject", "Check Friday")).ok, true);
});

test("hiring and rates are admin-only and validated", async () => {
  setup("staff");
  assert.equal((await billing.hireCandidate({ applicationId: ids.a, hireDate: "2027-01-04" })).ok, false);
  assert.equal((await billing.setPlacementRates(ids.a, { billRate: 30 })).ok, false);
  const db = setup("admin", { rpcs: { admin_mark_as_hired: ids.b } });
  assert.equal((await billing.hireCandidate({ applicationId: ids.a, hireDate: "2027-01-04", startDate: "2027-01-01" })).ok, false);
  assert.deepEqual(await billing.hireCandidate({ applicationId: ids.a, hireDate: "2027-01-04", billRate: 30 }), { ok: true, data: { placementId: ids.b } });
  assert.equal((await billing.setPlacementRates(ids.b, {})).ok, false);
  assert.equal((await billing.setPlacementRates(ids.b, { billRate: 32 })).ok, true);
  assert.equal(db.calls.at(-1).args.p_bill_rate, 32);
  assert.ok(state.revalidated.includes("/admin"));
});
