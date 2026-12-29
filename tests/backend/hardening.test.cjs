/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, setup, state, ids } = require("./harness.cjs");

const { dbError } = load("lib/actions/result.ts");
const tools = load("lib/actions/seeker-tools.ts");
const resumes = load("lib/actions/resumes.ts");
const jobs = load("lib/actions/jobs.ts");
const employer = load("lib/actions/employer.ts");
const messages = load("lib/actions/messages.ts");
const assessments = load("lib/actions/assessments.ts");
const applications = load("lib/actions/applications.ts");
const plans = load("lib/actions/plans.ts");
const staff = load("lib/actions/staff.ts");
const account = load("lib/account/actions.ts");
const { renderResumePdf } = load("lib/resume/pdf.ts");
const { containsIdentity } = load("lib/resume/redact.ts");
const { isResumeMime } = load("lib/resume/extract.ts");

const brokenAi = new Proxy({}, { get: () => async () => { throw new Error("provider down"); } });
const payload = (db, op) => db.calls.find((c) => c.op === op)?.payload;

test("database errors keep our messages and hide internal ones", (t) => {
  t.mock.method(console, "error", () => {});
  assert.equal(dbError({ code: "22023", message: "Pick a later time" }).error, "Pick a later time");
  assert.equal(dbError({ code: "23514", message: "Already hired" }).error, "Already hired");
  assert.match(dbError({ code: "23514", message: 'new row violates check constraint "x"' }).error, /out of range/);
  assert.match(dbError({ code: "42501", message: "new row violates row-level security policy" }).error, /access/);
  assert.equal(dbError({ code: "XX000", message: "internal detail" }, "Fallback").error, "Fallback");
  assert.match(dbError({ code: "PGRST202", message: "" }).error, /not available yet/);
});

test("malformed ids are refused before any query", async () => {
  const db = setup("seeker");
  assert.equal((await tools.deleteContact("nope")).ok, false);
  assert.equal((await applications.deleteMyApplication(42)).ok, false);
  assert.equal((await resumes.scoreResume(null)).ok, false);
  assert.equal((await jobs.favoriteMatch(ids.a, "yes")).ok, false);
  assert.equal(db.calls.length, 0);
  const staffDb = setup("staff");
  assert.equal((await staff.updateTaskStatus("x", "done")).ok, false);
  assert.equal((await employer.reviewCandidate("x", "yes")).ok, false);
  assert.equal(staffDb.calls.length, 0);
});

test("edits keep fields the caller left out", async () => {
  let db = setup("seeker", { tables: { cover_letters: [{ id: ids.a }] } });
  assert.equal((await tools.saveCoverLetter({ title: "Letter", body: "Hi" }, ids.a)).ok, true);
  assert.deepEqual(payload(db, "update"), { title: "Letter", body: "Hi" });

  db = setup("seeker", { tables: { networking_contacts: [{ id: ids.a }] } });
  assert.equal((await tools.saveContact({ fullName: "Sam" }, ids.a)).ok, true);
  assert.deepEqual(payload(db, "update"), { full_name: "Sam" });

  db = setup("staff", { tables: { learning_content: [{ id: ids.a }] } });
  assert.equal((await tools.saveLearningContent({ slug: "intro", kind: "lesson", title: "Intro" }, ids.a)).ok, true);
  assert.deepEqual(payload(db, "update"), { slug: "intro", kind: "lesson", title: "Intro" });
});

test("contact and learning fields are validated", async () => {
  setup("seeker");
  assert.match((await tools.saveContact({ fullName: "Sam", email: "bad" })).error, /email/);
  assert.match((await tools.saveContact({ fullName: "Sam", linkedinUrl: "javascript:alert(1)" })).error, /LinkedIn/);
  assert.match((await tools.saveContact({ fullName: "Sam", relationship: "enemy" })).error, /know this person/);
  setup("staff");
  assert.equal((await tools.saveLearningContent({ slug: "a", kind: "lesson", title: "A" })).ok, false);
  assert.equal((await tools.saveLearningContent({ slug: "ab", kind: "lesson", title: "Ab", url: "ftp://x" })).ok, false);
});

test("missing rows are reported and the search plan is created on save", async () => {
  setup("seeker");
  assert.equal((await tools.deleteCoverLetter(ids.a)).error, "Cover letter not found.");
  const db = setup("seeker", { tables: { search_plans: [{ seeker_id: ids.seeker }] } });
  assert.equal((await tools.updateSearchPlan({ targetTitle: "Nurse" })).ok, true);
  assert.equal(db.calls[0].rpc, "ensure_my_search_plan");
  assert.equal((await tools.updateSearchPlan({ targetDate: "2027-02-30" })).ok, false);
});

test("AI failures come back as readable errors", async (t) => {
  t.mock.method(console, "error", () => {});
  let db = setup("seeker");
  state.ai = brokenAi;
  assert.match((await tools.generateCoverLetter({ jobTitle: "Nurse", company: "Acme" })).error, /unavailable/);
  assert.equal(payload(db, "insert"), undefined);

  db = setup("seeker", { tables: { interview_sessions: [{ id: ids.a }] } });
  state.ai = brokenAi;
  assert.match((await tools.startMockInterview({ roleTitle: "Nurse" })).error, /unavailable/);
  assert.ok(db.calls.some((c) => c.table === "interview_sessions" && c.op === "delete"));

  setup("seeker", { tables: { resumes: [{ id: ids.a, resume_text: "Experience ".repeat(10) }] } });
  state.ai = brokenAi;
  assert.match((await resumes.scoreResume(ids.a)).error, /unavailable/);
  assert.match((await plans.requestBulletRewrite({ resumeId: ids.a, bullet: "Did things" })).error, /unavailable/);
});

test("a mock interview with an unusable link costs no usage", async () => {
  setup("seeker", { tables: { interview_sessions: { error: { code: "42501", message: "row-level security" } } } });
  assert.equal((await tools.startMockInterview({ roleTitle: "Nurse", jobMatchId: ids.a })).ok, false);
  assert.equal(state.admin.calls.length, 0);
});

test("locked rewrites still return only the purchase id", async () => {
  setup("seeker", { tables: { resumes: [{ id: ids.a, tailored_for_title: null }] } }, {
    rpcs: { server_create_rewrite: [{ purchase_id: ids.b, locked: true, status: "pending", rewrite_text: "secret", rationale: "secret" }] },
  });
  const r = await plans.requestBulletRewrite({ resumeId: ids.a, bullet: "Managed a team of five" });
  assert.deepEqual(r.data, { locked: true, purchaseId: ids.b, status: "pending" });
});

test("refreshing matches needs something to match on", async () => {
  setup("seeker", { tables: { seeker_profiles: [{ id: ids.seeker, onboarding_complete: false, desired_title: null, skills: [], resume_text: null }] } });
  assert.match((await jobs.refreshMyMatches()).error, /Add a resume/);
  assert.equal(state.admin.calls.length, 0);

  const db = setup("seeker", {
    tables: {
      seeker_profiles: [{ id: ids.seeker, onboarding_complete: false, desired_title: null, skills: [], resume_text: null }],
      search_plans: [{ seeker_id: ids.seeker, target_title: "Nurse" }],
    },
  }, { rpcs: { server_consume_ai_usage: { error: { code: "P0001", message: "Monthly limit reached" } } } });
  assert.match((await jobs.refreshMyMatches()).error, /limit/);
  assert.deepEqual(payload(db, "update"), { onboarding_complete: true, desired_title: "Nurse" });
});

test("identity is found in text, phone formats and PDF properties", async () => {
  const who = { fullName: "Dana Seeker", email: "dana@test.dev", phone: "(555) 123-4567", linkedinUrl: "https://www.linkedin.com/in/danaseeker" };
  assert.equal(containsIdentity("Call 555.123.4567", who), true);
  assert.equal(containsIdentity("linkedin.com/in/danaseeker", who), true);
  assert.equal(containsIdentity("Warehouse lead with ten years", who), false);

  const db = setup("staff", {
    tables: {
      profiles: [{ id: ids.seeker, full_name: who.fullName, email: who.email, phone: who.phone }],
      seeker_profiles: [{ id: ids.seeker, linkedin_url: who.linkedinUrl }],
    },
  });
  const body = "Warehouse lead with ten years of experience running busy shifts and training new staff.";
  const form = (title) => {
    const f = new FormData();
    f.set("seeker_id", ids.seeker);
    f.set("text", body);
    const pdf = renderResumePdf({ name: "Candidate", contact: [], title, content: null, fallbackText: body });
    f.set("file", new File([pdf], "r.pdf", { type: "application/pdf" }));
    return f;
  };
  assert.match((await resumes.saveRedactedResume(form("Dana Seeker resume"))).error, /name or contact/);
  assert.equal(db.calls.some((c) => c.storage), false);
  assert.equal((await resumes.saveRedactedResume(form("Candidate resume"))).ok, true);
  assert.equal(isResumeMime("toString"), false);
});

test("the redacted resume link never carries the storage path", async () => {
  const path = `${ids.seeker}/redacted-x.pdf`;
  setup("client", { rpcs: { employer_redacted_resume_path: path } }, { files: { [path]: new Uint8Array([1, 2, 3]) } });
  const r = await load("lib/actions/employer-portal.ts").getRedactedResumeFile(ids.a);
  assert.equal(r.data.base64, "AQID");
  assert.equal(JSON.stringify(r.data).includes(ids.seeker), false);
});

test("approved timesheets stay put and omitted notes are kept", async () => {
  const input = { placementId: ids.a, weekStart: "2026-12-28", hours: 40 };
  setup("staff", { tables: { timesheets: [{ id: ids.b, placement_id: ids.a, week_start: input.weekStart, status: "approved" }] } });
  assert.match((await employer.saveTimesheet(input)).error, /Reopen/);
  const db = setup("staff", { tables: { timesheets: [{ id: ids.b, placement_id: ids.a, week_start: input.weekStart, status: "draft" }] } });
  assert.equal((await employer.saveTimesheet(input)).ok, true);
  assert.equal("notes" in payload(db, "upsert"), false);
  assert.equal((await employer.billTimesheets({ clientId: ids.client, dueDays: 500 })).ok, false);
});

test("an empty notification list marks nothing", async () => {
  const db = setup("seeker");
  assert.deepEqual(await messages.markNotificationsRead([]), { ok: true, data: { updated: 0 } });
  assert.equal(db.calls.length, 0);
});

test("the correct answer follows its choice when blanks are dropped", async () => {
  const db = setup("staff", { rpcs: { staff_save_assessment_question: ids.a } });
  const r = await assessments.saveAssessmentQuestion({ type: "skills", position: 1, kind: "multiple_choice", prompt: "Pick one", choices: ["", "A", "B"], correctChoice: 2, points: 1, isActive: true });
  assert.equal(r.ok, true);
  assert.equal(db.calls[0].args.p_correct_choice, 1);
  setup("seeker");
  assert.equal((await assessments.saveAssessmentAnswers(ids.a, { [ids.b]: "x".repeat(5001) })).ok, false);
});

test("reminder statuses and coaching times are checked", async () => {
  setup("seeker");
  assert.equal((await applications.updateReminder(ids.a, { status: "later" })).ok, false);
  setup("staff");
  assert.match((await plans.scheduleCoachingSession({ sessionId: ids.a, coachId: ids.staff, scheduledAt: "2020-01-01T00:00:00Z" })).error, /future/);
});

test("account saves hide database details", async (t) => {
  t.mock.method(console, "error", () => {});
  setup("seeker", { tables: { profiles: { error: { code: "XX000", message: "internal" } } } });
  const f = new FormData();
  f.set("full_name", "Dana");
  assert.equal((await account.saveAccountProfile({}, f)).error, "Could not save your profile.");
});
