/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, setup, state, ids } = require("./harness.cjs");

const workspace = load("lib/actions/seeker-workspace.ts");
const portal = load("lib/actions/employer-portal.ts");
const programs = load("lib/actions/programs.ts");
const seeker = load("lib/data/seeker.ts");
const employer = load("lib/data/employer.ts");
const { extractResumeText } = load("lib/resume/extract.ts");

test("resume PDF contains the builder content", async () => {
  setup("seeker", {
    tables: {
      resumes: [{ id: ids.a, seeker_id: ids.seeker, title: "Ops", resume_text: null, content: { summary: "Reliable (warehouse) lead.", experience: [{ title: "Picker", company: "Acme", start: "2020", bullets: Array.from({ length: 20 }, (_, i) => `Moved ${i} pallets safely across the floor every shift with care and attention.`) }], skills: ["Forklift"] } }],
      profiles: [{ id: ids.seeker, full_name: "Dana Seeker", email: "dana@test.dev", phone: null, location: "Dallas" }],
    },
  });
  const r = await workspace.exportResumePdf(ids.a);
  assert.equal(r.ok, true);
  assert.equal(r.data.fileName, "dana-seeker-ops.pdf");
  const bytes = new Uint8Array(Buffer.from(r.data.base64, "base64"));
  const body = await extractResumeText(bytes, "application/pdf");
  assert.match(body, /Dana Seeker/);
  assert.match(body, /Reliable \(warehouse\) lead/);
  assert.match(body, /Forklift/);
});

test("long resumes paginate and empty ones are refused", async () => {
  const { renderResumePdf } = load("lib/resume/pdf.ts");
  const pdf = renderResumePdf({ name: "X", contact: [], title: "T", content: null, fallbackText: "word ".repeat(4000) }).toString("latin1");
  assert.ok(Number(pdf.match(/\/Count (\d+)/)[1]) > 1);
  setup("seeker", { tables: { resumes: [{ id: ids.a, seeker_id: ids.seeker, title: "Empty", content: {}, resume_text: null }] } });
  assert.equal((await workspace.exportResumePdf(ids.a)).ok, false);
  setup("client");
  assert.equal((await workspace.exportResumePdf(ids.a)).ok, false);
});

test("per-answer feedback is written by the service role", async () => {
  const row = { id: ids.a, session_id: ids.b, seeker_id: ids.seeker, question: "Tell me about yourself.", answer: null, graded_at: null };
  const db = setup("seeker", { tables: { interview_session_answers: [row], interview_sessions: [{ id: ids.b, role_title: "Picker", status: "in_progress" }] } }, { tables: { interview_session_answers: [row] } });
  const r = await workspace.gradeInterviewAnswer(ids.a, "I have led a warehouse team for five years and cut errors by 20%.");
  assert.equal(r.ok, true);
  assert.deepEqual(db.calls.find((c) => c.op === "update").payload, { answer: "I have led a warehouse team for five years and cut errors by 20%." });
  assert.equal(state.admin.calls[0].payload.score, r.data.score);
});

test("graded answers cannot be graded again", async () => {
  setup("seeker", { tables: { interview_session_answers: [{ id: ids.a, seeker_id: ids.seeker, graded_at: "2027-01-01" }] } });
  assert.match((await workspace.gradeInterviewAnswer(ids.a, "again")).error, /already been graded/);
});

test("hand-written cover letters link to a match", async () => {
  const db = setup("seeker", { tables: { job_matches: [{ id: ids.a, seeker_id: ids.seeker, job_title: "Picker", company: "Acme" }], cover_letters: [{ id: ids.b }] } });
  const r = await workspace.createCoverLetter({ body: "Dear team", jobMatchId: ids.a });
  assert.equal(r.ok, true);
  const row = db.calls.find((c) => c.op === "insert").payload;
  assert.equal(row.title, "Picker at Acme");
  assert.equal(row.source, "manual");
  assert.equal((await workspace.createCoverLetter({ body: "x", jobMatchId: ids.c })).error, "Job not found.");
  assert.equal((await workspace.linkCoverLetter(ids.b, { jobMatchId: ids.a, applicationId: ids.c })).ok, false);
});

test("outreach drafts and contact status are validated", async () => {
  const db = setup("seeker", { tables: { outreach_messages: [{ id: ids.a }], networking_contacts: [{ id: ids.b }] } });
  assert.equal((await workspace.createOutreach({ goal: "referral", channel: "linkedin", subject: "ignored", body: "Hi" })).ok, true);
  assert.equal(db.calls[0].payload.subject, null);
  assert.equal((await workspace.createOutreach({ goal: "spam", channel: "email", body: "Hi" })).ok, false);
  assert.equal((await workspace.setContactStatus(ids.b, "replied")).ok, true);
  assert.deepEqual(db.calls.at(-1).payload, { status: "replied" });
});

test("onboarding needs some profile content", async () => {
  setup("seeker", { tables: { seeker_profiles: [{ id: ids.seeker, onboarding_complete: false, skills: [], desired_title: null, resume_text: null }] } });
  assert.equal((await workspace.completeOnboarding()).ok, false);
  const db = setup("seeker", { tables: { seeker_profiles: [{ id: ids.seeker, onboarding_complete: false, skills: ["Forklift"] }] } });
  assert.equal((await workspace.completeOnboarding()).ok, true);
  assert.deepEqual(db.calls.at(-1).payload, { onboarding_complete: true });
});

test("share expiry is bounded", async () => {
  setup("seeker", { tables: { resume_shares: [{ id: ids.a, revoked_at: null }] } });
  assert.equal((await workspace.setResumeShareExpiry(ids.a, 181)).ok, false);
  assert.equal((await workspace.setResumeShareExpiry(ids.a, 30)).ok, true);
});

test("redacted resume file does not reveal the storage path", async () => {
  const path = `${ids.seeker}/redacted-1.pdf`;
  setup("client", { rpcs: { employer_redacted_resume_path: path } }, { files: { [path]: "%PDF-1.4 test" } });
  const r = await portal.getRedactedResumeFile(ids.a);
  assert.equal(r.data.mimeType, "application/pdf");
  assert.equal(JSON.stringify(r).includes(ids.seeker), false);
  setup("seeker");
  assert.equal((await portal.getRedactedResumeFile(ids.a)).ok, false);
});

test("company profile validates website and email", async () => {
  const db = setup("client", { tables: { client_profiles: [{ id: ids.client }] } });
  assert.equal((await portal.saveCompanyProfile({ companyName: "Acme", website: "javascript:alert(1)" })).ok, false);
  assert.equal((await portal.saveCompanyProfile({ companyName: "Acme", billingEmail: "nope" })).ok, false);
  assert.equal((await portal.saveCompanyProfile({ companyName: "Acme", website: "https://acme.test" })).ok, true);
  assert.equal(db.calls[0].payload.onboarding_complete, true);
});

test("employer loaders read candidates only through the api functions", async () => {
  const db = setup("client", {
    tables: { job_orders: [{ id: ids.a, client_id: ids.client, status: "received" }] },
    rpcs: { employer_dashboard: [{ open_roles: 1 }], employer_job_orders: [{ job_order_id: ids.a, status: "received" }], employer_review_queue: [{ job_order_id: ids.a, candidate_code: "C-1" }], employer_placements: [], employer_interviews: [], employer_timesheets: [] },
  });
  for (const r of await Promise.all([employer.loadEmployerDashboard(), employer.loadEmployerJobOrder(ids.a), employer.loadNextCandidate(), employer.loadCandidateQueue(), employer.loadEmployerInvoices(), employer.loadEmployerTimesheets(), employer.loadEmployerInterviews()])) {
    assert.equal(r.ok, true, r.error);
  }
  const tables = new Set(db.calls.filter((c) => c.table).map((c) => c.table));
  assert.deepEqual([...tables].sort(), ["client_profiles", "invoices", "job_orders"]);
  const invoices = db.calls.find((c) => c.table === "invoices");
  assert.ok(invoices.filters.some((f) => f[0] === "neq" && f[2] === "draft"));
  assert.equal(invoices.columns.includes("stripe"), false);
  setup("staff");
  assert.equal((await employer.loadEmployerDashboard()).ok, false);
});

test("assessment list computes the retake date", async () => {
  const submitted = new Date(Date.now() - 2 * 86_400_000).toISOString();
  setup("seeker", { tables: { assessments: [{ id: ids.a, seeker_id: ids.seeker, type: "skills", status: "scored", score: 80, submitted_at: submitted }] } });
  const r = await seeker.loadAssessments();
  const skills = r.data.find((a) => a.type === "skills");
  assert.equal(skills.canStart, false);
  assert.equal(skills.bestScore, 80);
  assert.ok(skills.retakeAt);
  assert.equal(r.data.find((a) => a.type === "problem_solving").canStart, true);
});

test("assessment detail hides results until scored", async () => {
  setup("seeker", {
    tables: { assessments: [{ id: ids.a, seeker_id: ids.seeker, status: "submitted", question_results: { q1: { points: 1, max_points: 1 } } }] },
    rpcs: { assessment_questions: [{ question_id: "q1", points: 1 }] },
  });
  const r = await seeker.loadAssessment(ids.a);
  assert.equal(r.data.questions[0].result, null);
  assert.equal("question_results" in r.data.assessment, false);
});

test("rewrite list never selects rewrite text", async () => {
  const db = setup("seeker", { tables: { rewrite_purchases: [{ id: ids.a, seeker_id: ids.seeker, status: "pending" }] } });
  const r = await seeker.loadMyRewrites();
  assert.equal(r.data[0].locked, true);
  assert.equal(db.calls.some((c) => c.rpc), false);
  assert.equal(state.admin.calls.length, 0);
});

test("share manager marks expired links inactive", async () => {
  setup("seeker", { tables: { resume_shares: [{ id: ids.a, seeker_id: ids.seeker, resume_id: ids.b, token: "t", revoked_at: null, expires_at: "2020-01-01T00:00:00Z" }] } });
  const r = await seeker.loadResumeShares();
  assert.equal(r.data[0].active, false);
  assert.equal(r.data[0].path, "/r/t");
});

test("seeker loaders refuse employers", async () => {
  setup("client");
  for (const r of await Promise.all([seeker.loadMockInterviews(), seeker.loadCoverLetters(), seeker.loadNetworking(), seeker.loadPlans()])) assert.equal(r.ok, false);
});

test("coaching and learning management", async () => {
  const db = setup("staff", { tables: { coaching_sessions: [{ id: ids.a, status: "requested" }], coaching_packages: [{ id: ids.b }], learning_content: [{ id: ids.c }] } });
  assert.equal((await programs.setCoachingOutcome(ids.a, "completed")).ok, false);
  assert.equal((await programs.setCoachingOutcome(ids.a, "cancelled")).ok, true);
  assert.equal((await programs.saveCoachingPackage({ slug: "Bad Slug", title: "x", priceCents: 1, sessionCount: 1 })).ok, false);
  assert.equal((await programs.saveCoachingPackage({ slug: "starter", title: "Starter", priceCents: 9900, sessionCount: 2 })).ok, true);
  assert.equal("is_published" in db.calls.at(-1).payload, false);
  assert.equal((await programs.setLearningPublished(ids.c, true)).ok, true);
  assert.equal((await programs.deleteLearningContent(ids.c)).ok, false);
});
