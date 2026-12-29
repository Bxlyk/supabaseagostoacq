/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, setup, ids } = require("./harness.cjs");

const backoffice = load("lib/data/backoffice.ts");
const reports = load("lib/data/reports.ts");
const admin = load("lib/data/admin.ts");
const exportsActions = load("lib/actions/exports.ts");
const { toCsv } = load("lib/data/csv.ts");

const profiles = [
  { id: ids.seeker, full_name: "Dana Seeker", email: "dana@test.dev", role: "seeker" },
  { id: ids.client, full_name: "Pat HR", email: "hr@acme.test", role: "client" },
  { id: ids.staff, full_name: "Sam Staff", email: "sam@test.dev", role: "staff" },
];
const base = {
  profiles,
  seeker_profiles: [{ id: ids.seeker, candidate_code: "C-1001" }],
  client_profiles: [{ id: ids.client, company_name: "Acme", assigned_staff_id: ids.staff, billing_email: null }],
};

test("staff loaders refuse other roles", async () => {
  for (const role of ["seeker", "client"]) {
    const db = setup(role);
    for (const r of await Promise.all([backoffice.loadStaffJobOrders(), backoffice.loadPipeline(), backoffice.loadStaffInbox(), admin.loadUser(ids.seeker), exportsActions.exportInvoicesCsv()])) {
      assert.equal(r.ok, false);
    }
    assert.equal(db.calls.length, 0);
  }
});

test("job order list adds employer, recruiter and counts", async () => {
  setup("staff", {
    tables: {
      ...base,
      job_orders: [{ id: ids.a, client_id: ids.client, assigned_staff_id: ids.staff, title: "Picker", status: "sourcing" }],
      applications: [{ id: ids.b, job_order_id: ids.a }],
      candidate_reviews: [{ id: ids.c, job_order_id: ids.a, decision: "pending" }],
    },
  });
  const r = await backoffice.loadStaffJobOrders({ status: "sourcing" });
  assert.equal(r.ok, true);
  assert.equal(r.data[0].employer.company, "Acme");
  assert.equal(r.data[0].recruiter.name, "Sam Staff");
  assert.equal(r.data[0].applicants, 1);
  assert.equal(r.data[0].pendingReviews, 1);
  assert.equal((await backoffice.loadStaffJobOrders({ status: "bogus" })).ok, false);
});

test("review detail hides the storage path", async () => {
  setup("staff", {
    tables: {
      ...base,
      seeker_profiles: [{ id: ids.seeker, candidate_code: "C-1001", redacted_resume_path: `${ids.seeker}/r.pdf` }],
      candidate_reviews: [{ id: ids.a, seeker_id: ids.seeker, client_id: ids.client, job_order_id: ids.b, application_id: ids.c }],
    },
  });
  const r = await backoffice.loadReview(ids.a);
  assert.equal(r.data.profile.hasRedactedFile, true);
  assert.equal("redacted_resume_path" in r.data.profile, false);
  assert.equal(r.data.candidate.candidateCode, "C-1001");
  assert.equal((await backoffice.loadReview("x")).error, "Review not found.");
});

test("calendar validates its range", async () => {
  setup("staff");
  assert.equal((await backoffice.loadInterviewCalendar({ from: "2027-01-02", to: "2027-01-01" })).ok, false);
  assert.equal((await backoffice.loadInterviewCalendar({ from: "2027-01-01", to: "2027-12-01" })).ok, false);
  assert.deepEqual((await backoffice.loadInterviewCalendar({ from: "2027-01-01", to: "2027-02-01" })).data, []);
});

test("thread messages come back oldest first", async () => {
  setup("staff", {
    tables: {
      ...base,
      message_threads: [{ id: ids.a, owner_id: ids.seeker, assigned_staff_id: ids.staff }],
      messages: [
        { id: "2", thread_id: ids.a, sender_id: ids.staff, body: "Hi", created_at: "2027-01-02" },
        { id: "1", thread_id: ids.a, sender_id: ids.seeker, body: "Hello", created_at: "2027-01-01" },
      ],
    },
  });
  const r = await backoffice.loadStaffThread(ids.a);
  assert.deepEqual(r.data.messages.map((m) => m.id), ["1", "2"]);
  assert.equal(r.data.messages[0].fromOwner, true);
  assert.equal(r.data.hasMore, false);
});

test("timesheet loader totals what can be billed", async () => {
  setup("staff", {
    tables: {
      ...base,
      placements: [{ id: ids.a, client_id: ids.client, seeker_id: ids.seeker, job_order_id: ids.b, bill_rate: 30, billing_type: "timesheet", status: "started" }],
      timesheets: [{ id: ids.c, placement_id: ids.a, hours: 10, status: "approved", invoice_id: null, week_start: "2027-01-04" }],
    },
  });
  const r = await backoffice.loadStaffTimesheets();
  assert.equal(r.data.billable[0].amount, 300);
  assert.equal(r.data.timesheets[0].placement.candidate.candidateCode, "C-1001");
});

test("reports are admin-only and filter by date", async () => {
  setup("staff");
  assert.equal((await reports.loadReport("invoices_detail")).ok, false);
  assert.equal((await exportsActions.exportReportCsv("invoices_detail")).ok, false);
  const db = setup("admin", { tables: { invoices_detail: [{ invoice_id: ids.a, amount: 10 }] } });
  assert.equal((await reports.loadReport("profiles")).ok, false);
  assert.equal((await reports.loadReport("__proto__")).ok, false);
  const r = await reports.loadReport("invoices_detail", { from: "2027-01-01", to: "2027-01-31" });
  assert.equal(r.data.rows.length, 1);
  assert.equal(db.calls[0].schema, "reporting");
  assert.deepEqual(db.calls[0].filters, [["gte", "created_on", "2027-01-01"], ["lte", "created_on", "2027-01-31"]]);
  await reports.loadReport("hires_by_month", { from: "2027-01-15" });
  assert.deepEqual(db.calls[1].filters, [["gte", "hire_month", "2027-01-01"]]);
  assert.equal((await reports.loadReport("invoices_detail", { from: "2027-02-01", to: "2027-01-01" })).ok, false);
});

test("reports page past 1,000 rows", async () => {
  const many = Array.from({ length: 1500 }, (_, i) => ({ seeker_id: String(i) }));
  setup("admin", { tables: { seekers_detail: many } });
  const r = await exportsActions.exportReportCsv("seekers_detail");
  assert.equal(r.data.rowCount, 1500);
  assert.match(r.data.fileName, /^seekers_detail_/);
});

test("CSV quotes cells and defuses formulas", () => {
  const csv = toCsv("x.csv", [{ a: '=HYPERLINK("x")', b: "one, two", c: -5, d: null }]);
  assert.equal(csv.content, 'a,b,c,d\r\n"\'=HYPERLINK(""x"")","one, two",-5,\r\n');
});

test("user list is admin-only and strips filter syntax", async () => {
  setup("staff");
  assert.equal((await admin.loadUsers()).ok, false);
  const db = setup("admin", { tables: base });
  const r = await admin.loadUsers({ query: "dana,role.eq.admin)" });
  assert.equal(r.ok, true);
  const or = db.calls[0].filters.find((f) => f[0] === "or")[2];
  assert.equal(or, "full_name.ilike.%dana role.eq.admin%,email.ilike.%dana role.eq.admin%");
});

test("staff user detail leaves out role history", async () => {
  const db = setup("staff", { tables: base });
  const r = await admin.loadUser(ids.client);
  assert.equal(r.data.kind, "client");
  assert.equal(r.data.recruiter.name, "Sam Staff");
  assert.equal(db.calls.some((c) => c.table === "role_changes"), false);
});

test("database errors become readable failures", async () => {
  setup("staff", { tables: { tasks: { error: { code: "PGRST205", message: "x" } } } });
  assert.match((await backoffice.loadTasks()).error, /not available yet/);
});
