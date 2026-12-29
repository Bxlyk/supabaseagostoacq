/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, setup, state, ids } = require("./harness.cjs");

const accounts = load("lib/actions/accounts.ts");
const adminData = load("lib/data/admin.ts");

const missing = { error: { code: "PGRST205", message: "Could not find the table in the schema cache" } };
const missingFn = { error: { code: "PGRST202", message: "Could not find the function in the schema cache" } };

function inviteAdmin() {
  const sent = [];
  const deleted = [];
  state.admin.auth = {
    admin: {
      inviteUserByEmail: async (email, options) => {
        sent.push({ email, options });
        return { data: { user: { id: ids.a } }, error: null };
      },
      deleteUser: async (id) => {
        deleted.push(id);
        return { error: null };
      },
    },
  };
  return { sent, deleted };
}

test("only admins invite staff or change account access", async () => {
  for (const role of ["seeker", "client", "staff", null]) {
    const db = setup(role);
    const { sent } = inviteAdmin();
    assert.equal((await accounts.inviteStaff({ email: "new@test.dev", fullName: "New" })).ok, false);
    assert.equal((await accounts.setAccountActive(ids.a, false)).ok, false);
    assert.equal((await adminData.loadAccountAccess()).ok, false);
    assert.equal(db.calls.length, 0);
    assert.equal(sent.length, 0);
  }
});

test("staff invites send no email while the migration is pending", async () => {
  setup("admin", { tables: { account_events: missing } });
  const { sent } = inviteAdmin();
  const r = await accounts.inviteStaff({ email: "new@test.dev", fullName: "New" });
  assert.match(r.error, /not available yet/);
  assert.equal(sent.length, 0);
  const access = await adminData.loadAccountAccess();
  assert.equal(access.data.available, false);
});

test("staff invites record the new account and clean up on failure", async () => {
  const db = setup("admin");
  let { sent } = inviteAdmin();
  const r = await accounts.inviteStaff({ email: " New@Test.dev ", fullName: "New" });
  assert.deepEqual(r, { ok: true, data: { userId: ids.a } });
  assert.equal(sent[0].email, "new@test.dev");
  assert.equal(sent[0].options.redirectTo, "http://localhost:3100/auth/invite");
  assert.deepEqual(db.calls.find((c) => c.rpc === "admin_record_staff_invite").args, { p_user_id: ids.a });

  setup("admin", { tables: { profiles: [{ id: ids.b, email: "new@test.dev" }] } });
  ({ sent } = inviteAdmin());
  assert.match((await accounts.inviteStaff({ email: "new@test.dev", fullName: "New" })).error, /already has an account/);
  assert.equal(sent.length, 0);

  setup("admin", { rpcs: { admin_record_staff_invite: { error: { code: "22023", message: "nope" } } } });
  const { deleted } = inviteAdmin();
  assert.equal((await accounts.inviteStaff({ email: "new@test.dev", fullName: "New" })).ok, false);
  assert.deepEqual(deleted, [ids.a]);
});

test("account access refuses self-deactivation and reports a pending migration", async () => {
  const db = setup("admin", { rpcs: { admin_set_account_active: missingFn } });
  assert.match((await accounts.setAccountActive(ids.admin, false)).error, /own account/);
  assert.equal(db.calls.length, 0);
  assert.match((await accounts.setAccountActive(ids.a, false, " left ")).error, /not available yet/);
  assert.deepEqual(db.calls[0].args, { p_user_id: ids.a, p_active: false, p_reason: "left" });
});

const reports = load("lib/data/reports.ts");

test("summary reports use the date-range function and fall back while it is pending", async () => {
  let db = setup("admin", { rpcs: { hiring_funnel_between: [{ job_order_id: "b" }, { job_order_id: "a" }] } });
  let r = await reports.loadReport("hiring_funnel", { from: "2027-01-01", to: "2027-01-31" });
  assert.equal(r.data.dated, true);
  assert.equal(r.data.from, "2027-01-01");
  assert.deepEqual(r.data.rows.map((x) => x.job_order_id), ["a", "b"]);
  assert.deepEqual(db.calls[0].args, { p_from: "2027-01-01", p_to: "2027-01-31" });

  db = setup("admin", { tables: { hiring_funnel: [{ job_order_id: "a" }] } });
  r = await reports.loadReport("hiring_funnel");
  assert.equal(r.data.dated, false);
  assert.equal(db.calls[0].table, "hiring_funnel");

  setup("admin", { rpcs: { hiring_funnel_between: missingFn }, tables: { hiring_funnel: [{ job_order_id: "a" }] } });
  r = await reports.loadReport("hiring_funnel", { from: "2027-01-01" });
  assert.equal(r.data.rangePending, true);
  assert.equal(r.data.from, null);
  assert.equal(r.data.rows.length, 1);
});

const share = load("lib/resume/share.ts");
const seekerData = load("lib/data/seeker.ts");

test("public share links include only the safe comment fields", async () => {
  const token = "a".repeat(48);
  const opened = [{ share_id: ids.a, title: "R", content: {}, resume_text: "x", owner_first_name: "Jo", allow_comments: true, expires_at: null }];
  setup(null, {}, { rpcs: { server_open_resume_share: opened, server_resume_share_comments: [{ author_name: "Sam", body: "Nice", created_at: "2027-01-01T00:00:00Z", seeker_id: ids.seeker }] } });
  const r = await share.openResumeShare(token);
  assert.deepEqual(r.comments, [{ author: "Sam", body: "Nice", at: "2027-01-01T00:00:00Z" }]);
  assert.equal(JSON.stringify(r).includes(ids.a), false);

  setup(null, {}, { rpcs: { server_open_resume_share: opened, server_resume_share_comments: missingFn } });
  assert.equal((await share.openResumeShare(token)).comments, null);

  setup(null, {}, { rpcs: { server_open_resume_share: [{ ...opened[0], allow_comments: false }] } });
  assert.equal((await share.openResumeShare(token)).comments, null);
  assert.equal(state.admin.calls.some((c) => c.rpc === "server_resume_share_comments"), false);
});

test("locked premium lessons never load their content", async () => {
  const entry = { id: ids.a, slug: "pro", kind: "lesson", title: "Pro", summary: "S", tags: [], is_premium: true, is_locked: true, sort_order: 1, published_at: null };
  let db = setup("seeker", { rpcs: { learning_catalog: [entry] }, tables: { learning_content: [{ id: ids.a, body: "secret" }] } });
  let r = await seekerData.loadLearningItem("pro");
  assert.equal(r.data.locked, true);
  assert.equal(r.data.body, null);
  assert.equal(db.calls.some((c) => c.table === "learning_content"), false);

  db = setup("seeker", { rpcs: { learning_catalog: [{ ...entry, is_locked: false }] }, tables: { learning_content: [{ id: ids.a, body: "open", url: null }] } });
  r = await seekerData.loadLearningItem("pro");
  assert.equal(r.data.body, "open");

  const row = { ...entry, position: 1, body: "secret", url: "https://x.test" };
  setup("seeker", { rpcs: { learning_catalog: missingFn }, tables: { learning_content: [row] } });
  r = await seekerData.loadLearningItem("pro");
  assert.equal(r.data.locked, true);
  assert.equal(r.data.url, null);
  const hub = await seekerData.loadLearningHub();
  assert.equal(hub.data[0].locked, true);

  setup("seeker", { rpcs: { learning_catalog: missingFn }, tables: { learning_content: [row], subscriptions: [{ seeker_id: ids.seeker, plan: "premium", status: "active" }] } });
  r = await seekerData.loadLearningItem("pro");
  assert.equal(r.data.locked, false);
});
