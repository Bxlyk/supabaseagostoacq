/**
 * Demo data for local testing. Every demo account uses @demo.agostoacq.test.
 *
 *   pnpm seed:demo         wipe previous demo data, then seed
 *   pnpm seed:demo:reset   wipe demo data only
 *
 * Writes to the linked Supabase project with SUPABASE_SECRET_KEY from .env.local.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/supabase/database.types";

const DEMO_DOMAIN = "demo.agostoacq.test";
const DEV_ADMIN_EMAIL = process.env.DEV_ADMIN_EMAIL ?? "dev-admin@agostoacq.test";
/** Central time is UTC-6 in winter; good enough for placing demo events. */
const CT_OFFSET_HOURS = 6;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (.env.local).");
  process.exit(1);
}

const db = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

function must<T>(label: string, result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  if (result.data == null) throw new Error(`${label}: no data`);
  return result.data as NonNullable<T>;
}

function check(label: string, result: { error: { message: string } | null }) {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
}

const nowUtc = new Date();
const todayCt = new Date(nowUtc.getTime() - CT_OFFSET_HOURS * 3_600_000);

/** An instant at `hour:minute` Central time, `days` from today. */
function ct(days: number, hour: number, minute = 0) {
  return new Date(
    Date.UTC(todayCt.getUTCFullYear(), todayCt.getUTCMonth(), todayCt.getUTCDate() + days, hour + CT_OFFSET_HOURS, minute),
  ).toISOString();
}

/** `YYYY-MM-DD`, `days` from today (Central). */
function dateCt(days: number) {
  return ct(days, 12).slice(0, 10);
}

/** `YYYY-MM-DD` of the Monday `weeks` from this week (Central). */
function mondayCt(weeks: number) {
  const sinceMonday = (todayCt.getUTCDay() + 6) % 7;
  return dateCt(weeks * 7 - sinceMonday);
}

/** 0 = Sunday; keeps "this week" demo events inside the current week. */
const weekday = todayCt.getUTCDay();

async function listUsers() {
  const users: { id: string; email?: string }[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`list users: ${error.message}`);
    users.push(...data.users);
    if (data.users.length < 200) break;
  }
  return users;
}

async function ensureDevAdmin(users: { id: string; email?: string }[]) {
  let id = users.find((u) => u.email === DEV_ADMIN_EMAIL)?.id;
  if (!id) {
    const { data, error } = await db.auth.admin.createUser({
      email: DEV_ADMIN_EMAIL,
      email_confirm: true,
      user_metadata: { role: "seeker", full_name: "Dev Admin" },
    });
    if (error || !data.user) throw new Error(`create dev admin: ${error?.message}`);
    id = data.user.id;
  }
  check("promote dev admin", await db.from("profiles").update({ role: "admin" }).eq("id", id));
  return id;
}

/** Remove leftover e2e chat lines that tests used to leave on demo threads. */
async function scrubE2eChatLeftovers(demoIds: string[]) {
  if (!demoIds.length) return;
  const threads = must("find demo threads", await db.from("message_threads").select("id").in("owner_id", demoIds));
  const threadIds = threads.map((t) => t.id);
  if (!threadIds.length) return;
  const messages = must("find demo messages", await db.from("messages").select("id, body").in("thread_id", threadIds));
  const leftoverIds = messages
    .filter((m) => /^(Following up|Checking in) \d+$/.test(m.body))
    .map((m) => m.id);
  if (leftoverIds.length) check("delete leftover e2e chat messages", await db.from("messages").delete().in("id", leftoverIds));
}

async function reset() {
  const users = await listUsers();
  const demoIds = users.filter((u) => u.email?.endsWith(`@${DEMO_DOMAIN}`)).map((u) => u.id);
  const devAdmin = users.find((u) => u.email === DEV_ADMIN_EMAIL)?.id;

  await scrubE2eChatLeftovers(demoIds);

  if (demoIds.length) {
    const placements = must("find placements", await db.from("placements").select("id").in("client_id", demoIds));
    const placementIds = placements.map((p) => p.id);
    if (placementIds.length) {
      check("delete placement history", await db.from("placement_status_history").delete().in("placement_id", placementIds));
    }
    check("delete invoices", await db.from("invoices").delete().in("client_id", demoIds));
    check("delete timesheets", await db.from("timesheets").delete().in("placement_id", placementIds.length ? placementIds : ["00000000-0000-0000-0000-000000000000"]));
    check("delete placements", await db.from("placements").delete().in("client_id", demoIds));
    check("delete interviews", await db.from("interviews").delete().in("seeker_id", demoIds));
    check("delete reviews", await db.from("candidate_reviews").delete().in("seeker_id", demoIds));
    check("delete applications", await db.from("applications").delete().in("seeker_id", demoIds));
    check("delete job matches", await db.from("job_matches").delete().in("seeker_id", demoIds));
    check("delete job orders", await db.from("job_orders").delete().in("client_id", demoIds));
    check("delete tasks for demo seekers", await db.from("tasks").delete().in("related_seeker_id", demoIds));
    check("delete tasks for demo employers", await db.from("tasks").delete().in("related_client_id", demoIds));
    check("delete tasks assigned to demo staff", await db.from("tasks").delete().in("assigned_to", demoIds));
    // These references do not cascade, so demo staff could not be deleted while they remain.
    check("unassign demo recruiters", await db.from("client_profiles").update({ assigned_staff_id: null }).in("assigned_staff_id", demoIds));
    check("unassign demo job orders", await db.from("job_orders").update({ assigned_staff_id: null }).in("assigned_staff_id", demoIds));
    check("clear demo invoice authors", await db.from("invoices").update({ created_by: null }).in("created_by", demoIds));
    check("delete tasks created by demo staff", await db.from("tasks").delete().in("created_by", demoIds));
    const redacted = must(
      "find redacted files",
      await db.from("seeker_profiles").select("redacted_resume_path").in("id", demoIds).not("redacted_resume_path", "is", null),
    );
    const redactedPaths = redacted.flatMap((r) => r.redacted_resume_path ?? []);
    if (redactedPaths.length) check("delete redacted files", await db.storage.from("resumes-redacted").remove(redactedPaths));
    for (const id of demoIds) check("delete user", await db.auth.admin.deleteUser(id));
  }
  check("delete learning content", await db.from("learning_content").delete().like("slug", "demo-%"));
  check("delete coaching packages", await db.from("coaching_packages").delete().like("slug", "demo-%"));
  if (devAdmin) check("clear dev admin notifications", await db.from("notifications").delete().eq("user_id", devAdmin));
  console.log(`Removed ${demoIds.length} demo accounts.`);
}

async function createDemoUser(slug: string, fullName: string, role: "seeker" | "client", companyName?: string) {
  const { data, error } = await db.auth.admin.createUser({
    email: `${slug}@${DEMO_DOMAIN}`,
    password: randomBytes(24).toString("base64url"),
    email_confirm: true,
    user_metadata: { role, full_name: fullName, ...(companyName ? { company_name: companyName } : {}) },
  });
  if (error || !data.user) throw new Error(`create ${slug}: ${error?.message}`);
  return data.user.id;
}

const SEEKERS = [
  ["daniel-kim", "Daniel Kim"],
  ["priya-shah", "Priya Shah"],
  ["marco-rossi", "Marco Rossi"],
  ["aisha-bello", "Aisha Bello"],
  ["lucas-moreau", "Lucas Moreau"],
  ["hana-sato", "Hana Sato"],
  ["tyrese-jackson", "Tyrese Jackson"],
  ["maria-lopez", "Maria Lopez"],
  ["ethan-brooks", "Ethan Brooks"],
  ["nora-khalil", "Nora Khalil"],
  ["sam-whitaker", "Sam Whitaker"],
  ["grace-oduya", "Grace Oduya"],
] as const;

/** Target role, skills and years for each demo seeker (drives resumes and job matches). */
const SEEKER_DETAILS: Record<(typeof SEEKERS)[number][0], { title: string; skills: string[]; years: number; score: number }> = {
  "daniel-kim": { title: "Warehouse Lead", skills: ["Forklift", "WMS", "Inventory", "OSHA"], years: 6, score: 74 },
  "priya-shah": { title: "HR Generalist", skills: ["Onboarding", "HRIS", "Benefits", "Employee relations"], years: 5, score: 86 },
  "marco-rossi": { title: "Forklift Operator", skills: ["Forklift", "Shipping", "Inventory"], years: 3, score: 63 },
  "aisha-bello": { title: "Warehouse Lead", skills: ["WMS", "Scheduling", "Forklift", "Safety"], years: 8, score: 88 },
  "lucas-moreau": { title: "HR Generalist", skills: ["Recruiting", "HRIS", "Payroll"], years: 4, score: 81 },
  "hana-sato": { title: "Medical Administrative Assistant", skills: ["EHR", "Scheduling", "Medical terminology", "Billing"], years: 4, score: 79 },
  "tyrese-jackson": { title: "Store Manager", skills: ["Retail operations", "P&L", "Scheduling", "Coaching"], years: 7, score: 71 },
  "maria-lopez": { title: "Financial Analyst", skills: ["Excel", "SQL", "Forecasting", "Forklift"], years: 3, score: 77 },
  "ethan-brooks": { title: "Accounts Payable Specialist", skills: ["Accounts payable", "NetSuite", "Reconciliation", "Excel"], years: 5, score: 84 },
  "nora-khalil": { title: "Medical Administrative Assistant", skills: ["EHR", "Insurance verification", "Scheduling"], years: 2, score: 58 },
  "sam-whitaker": { title: "Forklift Operator", skills: ["Forklift", "Loading", "Safety"], years: 1, score: 52 },
  "grace-oduya": { title: "Warehouse Lead", skills: ["WMS", "Forklift", "Training", "Inventory"], years: 9, score: 91 },
};

function gradeFor(score: number) {
  return score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 60 ? "D" : "F";
}

const CLIENTS = [
  ["acme", "Acme Logistics", "Logistics", "51-200"],
  ["globex", "Globex Health", "Healthcare", "201-500"],
  ["initech", "Initech Finance", "Financial services", "11-50"],
  ["umbrella", "Umbrella Retail", "Retail", "500+"],
  // No job orders yet, for the empty employer dashboard.
  ["vandelay", "Vandelay Imports", "Import/export", "11-50"],
] as const;

function redactedResume(d: { title: string; skills: string[]; years: number }) {
  return [
    `${d.title} with ${d.years} years of experience.`,
    "",
    `Experience: ${d.title}, previous employer (${2025 - d.years} to present).`,
    `- Led daily ${d.skills[0].toLowerCase()} work for a team of ${d.years + 2}.`,
    `- Improved ${d.skills[1].toLowerCase()} accuracy by ${10 + d.years}%.`,
    "",
    `Skills: ${d.skills.join(", ")}.`,
    "Education: Associate degree.",
  ].join("\n");
}

const PLAN_CHECKLIST = [
  { key: "target_role", label: "Choose your target role", stage: "target" },
  { key: "resume_score", label: "Get your resume to a B or better", stage: "resume" },
  { key: "apply_five", label: "Apply to five matched jobs", stage: "applying" },
  { key: "networking", label: "Reach out to three contacts", stage: "applying" },
  { key: "mock_interview", label: "Practice one mock interview", stage: "interview" },
  { key: "negotiate", label: "Review your offer with Bria", stage: "offer" },
];

async function seed() {
  const users = await listUsers();
  const devAdmin = await ensureDevAdmin(users);

  const seekers: Record<string, string> = {};
  const resumeIds: Record<string, string> = {};
  for (const [slug, name] of SEEKERS) seekers[slug] = await createDemoUser(slug, name, "seeker");

  for (const [slug, name] of SEEKERS) {
    const d = SEEKER_DETAILS[slug];
    check(
      `seeker profile ${slug}`,
      await db
        .from("seeker_profiles")
        .update({
          desired_title: d.title,
          skills: d.skills,
          experience_years: d.years,
          onboarding_complete: true,
          // Sam is left without one so staff can try redaction.
          redacted_resume_text: slug === "sam-whitaker" ? null : redactedResume(d),
        })
        .eq("id", seekers[slug]),
    );
    check(
      `search plan ${slug}`,
      await db.from("search_plans").insert({
        seeker_id: seekers[slug],
        target_title: d.title,
        target_location: "Dallas, TX",
        checklist: PLAN_CHECKLIST.map((item) => ({ ...item, done: item.stage === "target" || (item.key === "resume_score" && d.score >= 80) })),
      }),
    );
    const content = {
      summary: `${d.title} with ${d.years} years of experience.`,
      experience: [
        {
          title: d.title,
          company: "Previous employer",
          start: `${2025 - d.years}`,
          end: "Present",
          bullets: [`Led daily ${d.skills[0].toLowerCase()} work for a team of ${d.years + 2}`, `Improved ${d.skills[1].toLowerCase()} accuracy by ${10 + d.years}%`],
        },
      ],
      education: [{ school: "Dallas College", degree: "Associate degree" }],
      skills: d.skills,
    };
    const resume = must(
      `resume ${slug}`,
      await db.from("resumes").insert({ seeker_id: seekers[slug], title: `${name.split(" ")[0]} - ${d.title}`, source: "builder", content }).select("id").single(),
    );
    resumeIds[slug] = resume.id;
    for (const [i, score] of [d.score - 9, d.score].entries()) {
      check(
        `resume score ${slug}`,
        await db
          .from("resumes")
          .update({
            ai_score: score,
            ai_grade: gradeFor(score),
            ai_feedback: { summary: "Demo score", strengths: [], improvements: ["Add numbers to your bullets."], sections: { summary: "good", experience: "good", skills: "good", education: "needs_work" } },
            scored_at: ct(i - 10, 10),
          })
          .eq("id", resume.id),
      );
    }
  }

  const redactedPath = `${seekers["marco-rossi"]}/redacted-demo.txt`;
  check(
    "redacted file",
    await db.storage
      .from("resumes-redacted")
      .upload(redactedPath, new TextEncoder().encode(redactedResume(SEEKER_DETAILS["marco-rossi"])), { contentType: "text/plain" }),
  );
  check("redacted file path", await db.from("seeker_profiles").update({ redacted_resume_path: redactedPath }).eq("id", seekers["marco-rossi"]));
  const codes = new Map(
    must("candidate codes", await db.from("seeker_profiles").select("id, candidate_code").in("id", Object.values(seekers))).map((r) => [r.id, r.candidate_code]),
  );
  const codeOf = (slug: string) => codes.get(seekers[slug]) ?? null;

  // Scored assessments (the question-level detail lives with real attempts; demo rows carry totals only).
  const assessmentSpecs = [
    { seeker: "priya-shah", type: "skills", points: 6, max: 7, days: -6 },
    { seeker: "priya-shah", type: "critical_thinking", points: 5, max: 7, days: -5 },
    { seeker: "aisha-bello", type: "problem_solving", points: 7, max: 7, days: -9 },
    { seeker: "daniel-kim", type: "skills", points: 4, max: 7, days: -2 },
    { seeker: "hana-sato", type: "skills", points: 5, max: 7, days: -12 },
  ];
  for (const a of assessmentSpecs) {
    check(
      `assessment ${a.seeker}/${a.type}`,
      await db.from("assessments").insert({
        seeker_id: seekers[a.seeker],
        type: a.type,
        status: "scored",
        responses: {},
        points: a.points,
        max_points: a.max,
        score: Math.round((100 * a.points) / a.max),
        ai_feedback: "Demo result: clear examples; add measurable results.",
        started_at: ct(a.days, 9),
        submitted_at: ct(a.days, 9, 25),
        completed_at: ct(a.days, 9, 25),
        scored_at: ct(a.days, 9, 26),
      }),
    );
  }

  const clients: Record<string, string> = {};
  for (const [slug, company, industry, size] of CLIENTS) {
    const id = await createDemoUser(slug, `${company} Hiring`, "client", company);
    clients[slug] = id;
    check(
      `client profile ${slug}`,
      await db
        .from("client_profiles")
        .update({
          company_name: company,
          industry,
          company_size: size,
          onboarding_complete: true,
          website: `https://example.com/${slug}`,
          billing_email: `billing-${slug}@${DEMO_DOMAIN}`,
        })
        .eq("id", id),
    );
  }

  const staffId = await createDemoUser("jordan-reyes", "Jordan Reyes", "seeker");
  check("promote staff", await db.from("profiles").update({ role: "staff" }).eq("id", staffId));
  check(
    "client recruiters",
    await db.from("client_profiles").update({ assigned_staff_id: staffId }).in("id", [clients.acme, clients.globex, clients.initech]),
  );

  type Order = Database["public"]["Tables"]["job_orders"]["Insert"] & { key: string };
  const orderSpecs: Order[] = [
    { key: "wh-lead", required_skills: ["WMS", "Forklift", "Inventory", "Safety", "Scheduling"], client_id: clients.acme, title: "Warehouse Lead", job_type: "Full-time", openings: 3, openings_filled: 1, status: "interviewing", location: "Dallas, TX", pay_min: 52000, pay_max: 60000, pay_period: "year", urgency: "urgent", created_at: ct(-34, 9) },
    { key: "forklift", required_skills: ["Forklift", "Safety", "Loading", "Inventory"], client_id: clients.acme, title: "Forklift Operator", job_type: "Temp", openings: 6, openings_filled: 1, status: "sourcing", location: "Irving, TX", pay_min: 19, pay_max: 22, pay_period: "hour", urgency: "normal", created_at: ct(-18, 10) },
    { key: "hr-gen", required_skills: ["HRIS", "Onboarding", "Benefits", "Recruiting"], client_id: clients.globex, title: "HR Generalist", job_type: "Full-time", openings: 1, openings_filled: 0, status: "interviewing", location: "Houston, TX", pay_min: 62000, pay_max: 70000, pay_period: "year", urgency: "normal", created_at: ct(-26, 11) },
    { key: "med-admin", required_skills: ["EHR", "Scheduling", "Medical terminology", "Insurance verification"], client_id: clients.globex, title: "Medical Administrative Assistant", job_type: "Contract", openings: 2, openings_filled: 1, status: "sourcing", location: "Houston, TX", pay_min: 21, pay_max: 24, pay_period: "hour", urgency: "urgent", created_at: ct(-40, 9) },
    { key: "ap-spec", required_skills: ["Accounts payable", "Reconciliation", "NetSuite", "Excel"], client_id: clients.initech, title: "Accounts Payable Specialist", job_type: "Full-time", openings: 1, openings_filled: 1, status: "filled", location: "Austin, TX", pay_min: 55000, pay_max: 61000, pay_period: "year", urgency: "normal", created_at: ct(-58, 10) },
    { key: "analyst", required_skills: ["Excel", "SQL", "Forecasting"], client_id: clients.initech, title: "Financial Analyst", job_type: "Temp-to-hire", openings: 1, openings_filled: 0, status: "received", location: "Remote", pay_min: 34, pay_max: 40, pay_period: "hour", urgency: "low", created_at: ct(-3, 14) },
    { key: "store-mgr", required_skills: ["Retail operations", "Scheduling", "Coaching", "P&L"], client_id: clients.umbrella, title: "Store Manager", job_type: "Full-time", openings: 2, openings_filled: 0, status: "sourcing", location: "Fort Worth, TX", pay_min: 58000, pay_max: 66000, pay_period: "year", urgency: "normal", created_at: ct(-12, 9) },
    { key: "driver", required_skills: ["CDL", "Route planning"], client_id: clients.acme, title: "Delivery Driver", job_type: "Contract", openings: 1, openings_filled: 0, status: "cancelled", cancelled_reason: "The route was outsourced.", location: "Dallas, TX", pay_min: 22, pay_max: 25, pay_period: "hour", urgency: "low", created_at: ct(-20, 9) },
    { key: "cashier", required_skills: ["Cash handling", "Customer service"], client_id: clients.umbrella, title: "Seasonal Cashier", job_type: "Part-time", openings: 4, openings_filled: 0, status: "received", location: "Arlington, TX", pay_min: 15, pay_max: 16, pay_period: "hour", urgency: "urgent", created_at: ct(-2, 16) },
  ];
  const orders: Record<string, { id: string; client_id: string; title: string; job_type: string; location: string | null; description: string | null }> = {};
  for (const { key, ...row } of orderSpecs) {
    const inserted = must(
      `job order ${key}`,
      await db
        .from("job_orders")
        .insert({
          ...row,
          description: `${row.title} role in ${row.location}. You will own the day-to-day work and report to the site manager.`,
          requirements: `Hands-on experience with ${(row.required_skills ?? []).join(", ")}.`,
          start_date: row.status === "filled" || row.status === "cancelled" ? null : dateCt(14),
          assigned_staff_id: key === "cashier" ? null : staffId,
        })
        .select("id, client_id, title, job_type, location, description")
        .single(),
    );
    orders[key] = { ...inserted, job_type: inserted.job_type ?? "Full-time" };
  }
  const companyOf = (clientId: string) => CLIENTS.find(([slug]) => clients[slug] === clientId)?.[1] ?? "Employer";

  // Job board: each seeker matched against the listed (sourcing / interviewing) orders.
  const listed = orderSpecs.filter((o) => o.status === "sourcing" || o.status === "interviewing");
  const matchRows: Database["public"]["Tables"]["job_matches"]["Insert"][] = [];
  for (const [slug] of SEEKERS) {
    const d = SEEKER_DETAILS[slug];
    const have = new Set(d.skills.map((x) => x.toLowerCase()));
    for (const o of listed) {
      const required = o.required_skills ?? [];
      const hits = required.filter((x) => have.has(x.toLowerCase()));
      const missing = required.filter((x) => !have.has(x.toLowerCase()));
      const titleFit = d.title === o.title;
      const pct = Math.min(100, Math.round((hits.length / Math.max(required.length, 1)) * 75 + (titleFit ? 15 : 0) + Math.min(d.years, 10)));
      if (pct < 40) continue;
      matchRows.push({
        seeker_id: seekers[slug],
        job_order_id: orders[o.key].id,
        source: "agosto",
        job_title: o.title,
        company: companyOf(o.client_id),
        location: o.location ?? null,
        job_type: o.job_type ?? null,
        salary_min: o.pay_min ?? null,
        salary_max: o.pay_max ?? null,
        match_percentage: pct,
        qualification_tag: pct >= 75 ? "Qualified" : pct >= 50 ? "Borderline" : "Not yet qualified",
        must_have_hits: hits,
        missing_keywords: missing,
        why_qualified: hits.length ? [`You show ${hits.join(", ")}.`] : [],
        why_not_qualified: missing.length ? [`Not found on your resume: ${missing.join(", ")}.`] : [],
        is_transferable: !titleFit && hits.length >= 2,
        is_favorited: titleFit && pct >= 75,
      });
    }
  }
  const matches = must("job matches", await db.from("job_matches").insert(matchRows).select("id, seeker_id, job_order_id"));
  const matchId = (seekerId: string, orderId: string) => matches.find((m) => m.seeker_id === seekerId && m.job_order_id === orderId)?.id ?? null;
  check(
    "outside match",
    await db.from("job_matches").insert({
      seeker_id: seekers["priya-shah"],
      source: "external",
      external_id: "demo-outside-1",
      job_title: "People Operations Specialist",
      company: "Northwind Co",
      location: "Remote",
      job_type: "Full-time",
      job_url: "https://example.com/jobs/people-ops",
      match_percentage: 72,
      qualification_tag: "Borderline",
      must_have_hits: ["HRIS", "Onboarding"],
      missing_keywords: ["Workday"],
    }),
  );

  type AppSpec = { seeker: string; order: string; status: string; appliedDays: number };
  const appSpecs: AppSpec[] = [
    { seeker: "daniel-kim", order: "wh-lead", status: "applied", appliedDays: -2 },
    { seeker: "nora-khalil", order: "store-mgr", status: "applied", appliedDays: -1 },
    { seeker: "sam-whitaker", order: "forklift", status: "applied", appliedDays: 0 },
    { seeker: "grace-oduya", order: "med-admin", status: "applied", appliedDays: -3 },
    { seeker: "marco-rossi", order: "forklift", status: "reviewing", appliedDays: -6 },
    { seeker: "ethan-brooks", order: "store-mgr", status: "reviewing", appliedDays: -5 },
    { seeker: "maria-lopez", order: "analyst", status: "reviewing", appliedDays: -2 },
    { seeker: "priya-shah", order: "hr-gen", status: "interview", appliedDays: -9 },
    { seeker: "aisha-bello", order: "wh-lead", status: "interview", appliedDays: -11 },
    { seeker: "hana-sato", order: "med-admin", status: "interview", appliedDays: -8 },
    { seeker: "tyrese-jackson", order: "store-mgr", status: "interview", appliedDays: -7 },
    { seeker: "lucas-moreau", order: "hr-gen", status: "offer", appliedDays: -15 },
    { seeker: "grace-oduya", order: "wh-lead", status: "hired", appliedDays: -25 },
    { seeker: "ethan-brooks", order: "ap-spec", status: "hired", appliedDays: -48 },
    { seeker: "maria-lopez", order: "forklift", status: "hired", appliedDays: -14 },
    { seeker: "nora-khalil", order: "med-admin", status: "hired", appliedDays: -30 },
    { seeker: "daniel-kim", order: "cashier", status: "declined", appliedDays: -4 },
  ];

  const apps: { id: string; spec: AppSpec }[] = [];
  for (const spec of appSpecs) {
    const order = orders[spec.order];
    const app = must(
      `application ${spec.seeker}/${spec.order}`,
      await db
        .from("applications")
        .insert({
          seeker_id: seekers[spec.seeker],
          job_order_id: order.id,
          job_match_id: matchId(seekers[spec.seeker], order.id),
          job_title: order.title,
          company: companyOf(order.client_id),
          location: order.location,
          job_description: order.description,
          status: spec.status,
          applied_at: ct(spec.appliedDays, 10, 15),
        })
        .select("id")
        .single(),
    );
    apps.push({ id: app.id, spec });
    check(
      `match applied ${spec.seeker}`,
      await db
        .from("job_matches")
        .update({ applied_at: ct(spec.appliedDays, 10, 15) })
        .eq("seeker_id", seekers[spec.seeker])
        .eq("job_order_id", order.id),
    );
    if (["reviewing", "interview", "offer", "hired"].includes(spec.status)) {
      check(
        `review ${spec.seeker}`,
        await db.from("candidate_reviews").insert({
          application_id: app.id,
          job_order_id: order.id,
          client_id: order.client_id,
          seeker_id: seekers[spec.seeker],
          decision: spec.status === "reviewing" ? "pending" : "yes",
          reviewed_at: spec.status === "reviewing" ? null : ct(spec.appliedDays + 3, 11),
          recruiter_note: "Strong fit; reliable references.",
          client_note_to_bria: spec.status === "interview" ? "Please schedule this week." : null,
        }),
      );
    }
  }
  const appFor = (seeker: string, order: string) => apps.find((a) => a.spec.seeker === seeker && a.spec.order === order)!;

  // A withdrawn review staff can resubmit.
  const withdrawn = appFor("grace-oduya", "med-admin");
  check(
    "withdrawn review",
    await db.from("candidate_reviews").insert({
      application_id: withdrawn.id,
      job_order_id: orders["med-admin"].id,
      client_id: orders["med-admin"].client_id,
      seeker_id: seekers["grace-oduya"],
      decision: "withdrawn",
      recruiter_note: "Transferable scheduling experience.",
    }),
  );

  check(
    "staff notes",
    await db.from("application_staff_notes").insert([
      { application_id: appFor("daniel-kim", "wh-lead").id, notes: "Phone screen went well. Confirm forklift certification before submitting.", updated_by: staffId },
      { application_id: appFor("marco-rossi", "forklift").id, notes: "Available for second shift. Prefers text messages.", updated_by: staffId },
      { application_id: appFor("aisha-bello", "wh-lead").id, notes: "Asking for the top of the pay range.", updated_by: staffId },
      { application_id: appFor("lucas-moreau", "hr-gen").id, notes: "Offer sent. Follow up in two days.", updated_by: devAdmin },
    ]),
  );

  // Outside jobs on seekers' own trackers (follow-up reminders are added by the database).
  const outsideApps = [
    { seeker: "priya-shah", title: "People Operations Specialist", company: "Northwind Co", status: "applied", source: "link", url: "https://example.com/jobs/people-ops", appliedDays: -9 },
    { seeker: "priya-shah", title: "HR Business Partner", company: "Contoso", status: "interview", source: "manual", url: null, appliedDays: -12 },
    { seeker: "daniel-kim", title: "Distribution Supervisor", company: "Fabrikam", status: "applied", source: "link", url: "https://example.com/jobs/distribution", appliedDays: -3 },
    { seeker: "daniel-kim", title: "Inventory Supervisor", company: "Contoso Freight", status: "interview", source: "manual", url: null, appliedDays: -8 },
    { seeker: "hana-sato", title: "Patient Coordinator", company: "Tailspin Clinic", status: "declined", source: "manual", url: null, appliedDays: -20 },
  ];
  const outsideIds: Record<string, string> = {};
  for (const o of outsideApps) {
    const outside = must(
      `outside application ${o.seeker}`,
      await db
        .from("applications")
        .insert({
          seeker_id: seekers[o.seeker],
          job_title: o.title,
          company: o.company,
          status: o.seeker === "daniel-kim" && o.status === "interview" ? "applied" : o.status,
          source: o.source,
          job_url: o.url,
          location: "Dallas, TX",
          job_description: `${o.company} is hiring a ${o.title} to join a growing team.`,
          applied_at: ct(o.appliedDays, 9),
          notes: o.status === "interview" ? "Second round next week." : null,
        })
        .select("id")
        .single(),
    );
    outsideIds[o.title] = outside.id;
    if (o.seeker === "daniel-kim" && o.status === "interview") {
      check("status history", await db.from("applications").update({ status: "interview" }).eq("id", outside.id));
    }
    if (o.status === "interview") {
      check(
        `reminder ${o.seeker}`,
        await db.from("application_reminders").insert({
          application_id: outside.id,
          seeker_id: seekers[o.seeker],
          remind_at: ct(1, 9),
          note: "Send a thank-you note",
        }),
      );
    }
  }
  check(
    "withdrawn application",
    await db.from("applications").insert({
      seeker_id: seekers["sam-whitaker"],
      job_order_id: orders["wh-lead"].id,
      job_title: orders["wh-lead"].title,
      company: companyOf(orders["wh-lead"].client_id),
      status: "withdrawn",
      applied_at: ct(-10, 10),
    }),
  );

  // Interviews: two today (one done, one upcoming), the rest this week. Tyrese is left unscheduled.
  const nowHourCt = todayCt.getUTCHours();
  const upcomingHour = Math.min(Math.max(nowHourCt + 2, 9), 16);
  const interviewSpecs = [
    { seeker: "priya-shah", order: "hr-gen", at: ct(0, upcomingHour), minutes: 45, format: "video", link: "https://meet.google.com/demo-hr-gen" },
    { seeker: "aisha-bello", order: "wh-lead", at: ct(0, Math.max(9, Math.min(upcomingHour - 3, 13))), minutes: 30, format: "phone", link: null },
    { seeker: "hana-sato", order: "med-admin", at: ct(weekday < 6 ? 1 : -1, 11), minutes: 30, format: "onsite", link: "Globex Health, 4th floor" },
    { seeker: "lucas-moreau", order: "hr-gen", at: ct(-1, 14), minutes: 60, format: "video", link: "https://meet.google.com/demo-final", status: "completed" },
    { seeker: "lucas-moreau", order: "hr-gen", at: ct(-6, 10), minutes: 30, format: "phone", link: null, status: "cancelled" },
  ];
  for (const spec of interviewSpecs) {
    const app = appFor(spec.seeker, spec.order);
    const order = orders[spec.order];
    check(
      `interview ${spec.seeker}`,
      await db.from("interviews").insert({
        application_id: app.id,
        seeker_id: seekers[spec.seeker],
        job_order_id: order.id,
        client_id: order.client_id,
        scheduled_at: spec.at,
        duration_minutes: spec.minutes,
        format: spec.format,
        location_or_link: spec.link,
        notes: spec.format === "onsite" ? "Bring a photo ID and check in at the front desk." : "Have two examples of your recent work ready.",
        status: spec.status ?? "scheduled",
        created_by: staffId,
      }),
    );
  }

  // Placements + invoices for the four hires.
  const hires = [
    { seeker: "grace-oduya", order: "wh-lead", hireDays: -4, startDays: weekday < 6 ? 1 : 0, fee: 11200, invoiceStatus: "sent", dueDays: 26 },
    { seeker: "ethan-brooks", order: "ap-spec", hireDays: -36, startDays: -29, fee: 11600, invoiceStatus: "paid", dueDays: -6 },
    { seeker: "maria-lopez", order: "forklift", hireDays: -8, startDays: -5, fee: null, invoiceStatus: "sent", dueDays: 5 },
    { seeker: "nora-khalil", order: "med-admin", hireDays: -20, startDays: -15, fee: null, invoiceStatus: "overdue", dueDays: -3 },
  ];
  for (const h of hires) {
    const app = appFor(h.seeker, h.order);
    const order = orders[h.order];
    const timesheet = h.fee === null;
    const placement = must(
      `placement ${h.seeker}`,
      await db
        .from("placements")
        .insert({
          application_id: app.id,
          seeker_id: seekers[h.seeker],
          job_order_id: order.id,
          client_id: order.client_id,
          hire_date: dateCt(h.hireDays),
          start_date: dateCt(h.startDays),
          job_type: order.job_type,
          billing_type: timesheet ? "timesheet" : "placement_fee",
          fee_amount: h.fee,
          pay_rate: timesheet ? 20 : null,
          bill_rate: timesheet ? 31 : null,
          pay_period: timesheet ? "hour" : "year",
          status: "started",
          status_date: dateCt(h.startDays),
          recorded_by: devAdmin,
        })
        .select("id")
        .single(),
    );
    check(
      `placement history ${h.seeker}`,
      await db.from("placement_status_history").insert({ placement_id: placement.id, status: "started", status_date: dateCt(h.startDays), changed_by: devAdmin, note: "Demo hire" }),
    );
    const amount = h.fee ?? 31 * 40 * 2;
    const createdAt = ct(Math.max(h.hireDays, -todayCt.getUTCDate() + 1), 9);
    const billed = [3, 2].map((weeksAgo) => ({ id: randomUUID(), weeksAgo }));
    const lines = timesheet
      ? billed.map((w) => ({
          description: `${order.title} · week of ${mondayCt(-w.weeksAgo)}`,
          candidate_code: codeOf(h.seeker),
          timesheet_id: w.id,
          quantity: 40,
          unit_price: 31,
          amount: 1240,
        }))
      : [{ description: `Placement fee: ${order.title}`, candidate_code: codeOf(h.seeker), quantity: 1, unit_price: amount, amount }];
    const invoice = must(
      `invoice ${h.seeker}`,
      await db.from("invoices").insert({
        client_id: order.client_id,
        job_order_id: order.id,
        placement_id: placement.id,
        invoice_number: "",
        invoice_type: timesheet ? "timesheet" : "placement_fee",
        amount,
        line_items: lines,
        status: h.invoiceStatus,
        sent_at: createdAt,
        due_date: dateCt(h.dueDays),
        paid_at: h.invoiceStatus === "paid" ? ct(h.dueDays - 2, 10) : null,
        description: timesheet ? `Timesheets · ${order.title}` : `Placement fee · ${order.title}`,
        created_by: devAdmin,
        created_at: createdAt,
      }).select("id").single(),
    );
    if (!timesheet) check(`placement invoice ${h.seeker}`, await db.from("placements").update({ invoice_id: invoice.id }).eq("id", placement.id));
    if (timesheet) {
      // Two billed weeks on that invoice, then one of each other state across the two placements.
      const acme = h.order === "forklift";
      const weeks = [
        ...billed.map((w) => ({ id: w.id, weeksAgo: w.weeksAgo, hours: 40, status: "billed", invoiceId: invoice.id as string | null })),
        { id: randomUUID(), weeksAgo: 1, hours: 37.5, status: acme ? "submitted" : "approved", invoiceId: null },
        { id: randomUUID(), weeksAgo: acme ? 0 : 4, hours: 16, status: acme ? "draft" : "rejected", invoiceId: null },
      ];
      for (const w of weeks) {
        const approved = w.status === "billed" || w.status === "approved";
        check(
          `timesheet ${h.seeker} -${w.weeksAgo}w`,
          await db.from("timesheets").insert({
            id: w.id,
            placement_id: placement.id,
            week_start: mondayCt(-w.weeksAgo),
            hours: w.hours,
            status: w.status,
            invoice_id: w.invoiceId,
            notes: w.status === "submitted" ? "Left early Friday for a training session." : null,
            client_note: w.status === "rejected" ? "The schedule shows 12 hours this week." : null,
            submitted_by: w.status === "draft" ? null : staffId,
            submitted_at: w.status === "draft" ? null : ct(-7 * w.weeksAgo + 4, 17),
            approved_by: approved ? order.client_id : null,
            approved_at: approved ? ct(-7 * w.weeksAgo + 5, 10) : null,
          }),
        );
      }
    }
  }
  check(
    "extra invoices",
    await db.from("invoices").insert([
      {
        client_id: clients.acme,
        job_order_id: orders["wh-lead"].id,
        invoice_number: "",
        invoice_type: "other",
        amount: 750,
        line_items: [{ description: "Onsite safety training", quantity: 3, unit_price: 250, amount: 750 }],
        status: "draft",
        due_date: dateCt(30),
        description: "Onsite safety training",
        created_by: staffId,
      },
      {
        client_id: clients.umbrella,
        job_order_id: orders["store-mgr"].id,
        invoice_number: "",
        invoice_type: "other",
        amount: 500,
        line_items: [{ description: "Search retainer", quantity: 1, unit_price: 500, amount: 500 }],
        status: "cancelled",
        sent_at: ct(-10, 9),
        due_date: dateCt(4),
        description: "Search retainer",
        created_by: devAdmin,
      },
    ]),
  );

  // Chat: a thread per active seeker, messages on weekday business hours over the last four weeks.
  const chatty = ["priya-shah", "aisha-bello", "marco-rossi", "hana-sato", "tyrese-jackson", "lucas-moreau"];
  const lines = [
    "Hi Bria, quick question about my interview.",
    "Thanks! I updated my resume like you suggested.",
    "Is the start date still Monday?",
    "Got it, I'll bring my ID and certifications.",
    "Can we move our call to tomorrow?",
  ];
  let messageCount = 0;
  for (const [i, slug] of chatty.entries()) {
    const thread = must(
      `thread ${slug}`,
      await db.from("message_threads").insert({ owner_id: seekers[slug], kind: "seeker_bria", assigned_staff_id: staffId }).select("id").single(),
    );
    const rows = [];
    for (let k = 0; k < 6 + i; k++) {
      const daysAgo = -((k * 3 + i * 2) % 27) - 1;
      const day = new Date(ct(daysAgo, 12)).getUTCDay();
      const shift = day === 0 ? 1 : day === 6 ? -1 : 0;
      const fromSeeker = k % 2 === 0;
      rows.push({
        thread_id: thread.id,
        sender_id: fromSeeker ? seekers[slug] : staffId,
        body: fromSeeker ? lines[(k + i) % lines.length] : "Sounds good, I'll follow up shortly.",
        created_at: ct(daysAgo + shift, 8 + ((k * 2 + i) % 7), (k * 13) % 60),
        is_read: k < 4 + i,
      });
    }
    rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
    check(`messages ${slug}`, await db.from("messages").insert(rows));
    messageCount += rows.length;
  }

  // An employer conversation still waiting for a reply.
  const employerThread = must(
    "employer thread",
    await db.from("message_threads").insert({ owner_id: clients.acme, kind: "client_bria", assigned_staff_id: staffId }).select("id").single(),
  );
  const employerRows = [
    { thread_id: employerThread.id, sender_id: clients.acme, body: "Can we add two more forklift openings for next week?", created_at: ct(-2, 10), is_read: true },
    { thread_id: employerThread.id, sender_id: staffId, body: "Yes, I'll update the job order today.", created_at: ct(-2, 11, 20), is_read: true },
    { thread_id: employerThread.id, sender_id: clients.acme, body: "Thanks! Also, is the timesheet for last week ready?", created_at: ct(0, 8, 15), is_read: false },
  ];
  check("employer messages", await db.from("messages").insert(employerRows));
  messageCount += employerRows.length;

  // The dev seeker's conversation, and one nobody has picked up yet.
  for (const [slug, assignee] of [["daniel-kim", staffId], ["sam-whitaker", null]] as const) {
    const thread = must(
      `thread ${slug}`,
      await db.from("message_threads").insert({ owner_id: seekers[slug], kind: "seeker_bria", assigned_staff_id: staffId }).select("id").single(),
    );
    const rows = [
      ...(assignee ? [{ thread_id: thread.id, sender_id: assignee, body: "Thanks for applying. I'll review your resume today.", created_at: ct(-2, 11), is_read: true }] : []),
      { thread_id: thread.id, sender_id: seekers[slug], body: "Is there anything else you need from me?", created_at: ct(-1, 9, 30), is_read: false },
    ];
    check(`messages ${slug}`, await db.from("messages").insert(rows));
    // Unassigned afterwards so the message does not notify real admins.
    if (!assignee) check(`unassign thread ${slug}`, await db.from("message_threads").update({ assigned_staff_id: null }).eq("id", thread.id));
    messageCount += rows.length;
  }

  // Seeker tools: cover letters, networking, practice interviews, a share link, learning hub.
  check(
    "cover letters",
    await db.from("cover_letters").insert([
      { seeker_id: seekers["priya-shah"], title: "People Operations Specialist at Northwind Co", job_title: "People Operations Specialist", company: "Northwind Co", tone: "warm", source: "ai", body: "Dear Northwind hiring team,\n\nI have spent six years in HR operations and would love to bring that to your people team.\n\nBest,\nPriya" },
      { seeker_id: seekers["daniel-kim"], title: "General cover letter", tone: "professional", source: "manual", body: "Dear hiring manager,\n\nI lead warehouse teams that ship on time and keep inventory accurate.\n\nDaniel" },
      {
        seeker_id: seekers["daniel-kim"],
        title: "Warehouse Lead at Acme Logistics",
        job_title: "Warehouse Lead",
        company: "Acme Logistics",
        job_match_id: matchId(seekers["daniel-kim"], orders["wh-lead"].id),
        tone: "professional",
        source: "ai",
        body: "Dear Acme hiring team,\n\nSix years running warehouse shifts taught me to keep people safe and orders moving.\n\nDaniel",
      },
      {
        seeker_id: seekers["daniel-kim"],
        title: "Distribution Supervisor at Fabrikam",
        job_title: "Distribution Supervisor",
        company: "Fabrikam",
        application_id: outsideIds["Distribution Supervisor"],
        tone: "concise",
        source: "manual",
        body: "Hello Fabrikam team,\n\nI would like to bring my inventory and WMS experience to your distribution floor.\n\nDaniel",
      },
    ]),
  );
  const contact = must(
    "networking contact",
    await db.from("networking_contacts").insert({ seeker_id: seekers["priya-shah"], full_name: "Alex Rivera", company: "Northwind Co", role_title: "HR Director", relationship: "alumni", status: "to_contact", linkedin_url: "https://www.linkedin.com/in/demo-alex" }).select("id").single(),
  );
  check(
    "more contacts",
    await db.from("networking_contacts").insert([
      { seeker_id: seekers["priya-shah"], full_name: "Jamie Chen", company: "Globex Health", role_title: "Recruiter", relationship: "recruiter", status: "replied", last_contacted_at: ct(-6, 11) },
      { seeker_id: seekers["daniel-kim"], full_name: "Morgan Lee", company: "Fabrikam", role_title: "Operations Manager", relationship: "former_colleague", status: "to_contact" },
    ]),
  );
  const danielContacts = must(
    "daniel contacts",
    await db
      .from("networking_contacts")
      .insert([
        { seeker_id: seekers["daniel-kim"], full_name: "Riley Brooks", company: "Acme Logistics", role_title: "Talent Partner", email: "riley@example.com", relationship: "recruiter", status: "contacted", last_contacted_at: ct(-5, 10), next_follow_up_at: ct(2, 10) },
        { seeker_id: seekers["daniel-kim"], full_name: "Casey Nguyen", company: "Contoso Freight", role_title: "Site Manager", relationship: "hiring_manager", status: "meeting", last_contacted_at: ct(-2, 14), notes: "Met at the logistics job fair." },
      ])
      .select("id, full_name"),
  );
  const riley = danielContacts.find((c) => c.full_name === "Riley Brooks")!.id;
  const casey = danielContacts.find((c) => c.full_name === "Casey Nguyen")!.id;
  check(
    "outreach",
    await db.from("outreach_messages").insert([
      { seeker_id: seekers["priya-shah"], contact_id: contact.id, goal: "referral", channel: "linkedin", source: "ai", status: "sent", body: "Hi Alex, fellow alum here. I'm applying for the People Operations role at Northwind and would value a quick chat." },
      { seeker_id: seekers["priya-shah"], contact_id: contact.id, goal: "thank_you", channel: "email", source: "ai", status: "draft", subject: "Thank you", body: "Thanks again for your time, Alex." },
      { seeker_id: seekers["daniel-kim"], contact_id: riley, goal: "cold_email", channel: "email", source: "manual", status: "sent", sent_at: ct(-5, 10), subject: "Warehouse Lead opening", body: "Hi Riley, I applied for the Warehouse Lead role and would be glad to share more." },
      { seeker_id: seekers["daniel-kim"], contact_id: casey, goal: "follow_up", channel: "linkedin", source: "ai", status: "draft", body: "Hi Casey, thanks for the conversation. Looking forward to next steps." },
    ]),
  );
  const practice = must(
    "practice session",
    await db
      .from("interview_sessions")
      .insert({ seeker_id: seekers["priya-shah"], role_title: "HR Generalist", status: "completed", overall_score: 78, overall_feedback: "You answered 2 of 2 questions.", started_at: ct(-3, 18), completed_at: ct(-3, 18, 25) })
      .select("id")
      .single(),
  );
  check(
    "practice answers",
    await db.from("interview_session_answers").insert([
      { session_id: practice.id, seeker_id: seekers["priya-shah"], position: 1, question: "Tell me about a time you resolved an employee conflict.", answer: "I met both people separately, then together, and we agreed on a shared schedule.", answered_at: ct(-3, 18, 10), score: 82, feedback: { feedback: "Clear structure.", strengths: ["Specific steps"], improvements: ["Share the result in numbers"] }, graded_at: ct(-3, 18, 25) },
      { session_id: practice.id, seeker_id: seekers["priya-shah"], position: 2, question: "How do you keep HR records accurate?", answer: "Monthly audits against payroll.", answered_at: ct(-3, 18, 20), score: 74, feedback: { feedback: "Good start.", strengths: ["Routine"], improvements: ["Mention tools you use"] }, graded_at: ct(-3, 18, 25) },
    ]),
  );
  const daniel = seekers["daniel-kim"];
  const finished = must(
    "daniel finished practice",
    await db
      .from("interview_sessions")
      .insert({ seeker_id: daniel, role_title: "Warehouse Lead", status: "completed", overall_score: 71, overall_feedback: "You answered 1 of 1 questions.", started_at: ct(-6, 19), completed_at: ct(-6, 19, 15) })
      .select("id")
      .single(),
  );
  const ongoing = must(
    "daniel open practice",
    await db
      .from("interview_sessions")
      .insert({ seeker_id: daniel, role_title: "Inventory Supervisor", application_id: outsideIds["Inventory Supervisor"], status: "in_progress", started_at: ct(-1, 19) })
      .select("id")
      .single(),
  );
  check(
    "daniel practice answers",
    await db.from("interview_session_answers").insert([
      { session_id: finished.id, seeker_id: daniel, position: 1, question: "How do you keep a warehouse shift safe?", answer: "Daily equipment checks and a five-minute safety huddle.", answered_at: ct(-6, 19, 10), score: 71, feedback: { feedback: "Solid routine.", strengths: ["Concrete habits"], improvements: ["Add a result"] }, graded_at: ct(-6, 19, 15) },
      { session_id: ongoing.id, seeker_id: daniel, position: 1, question: "Tell me about a time you fixed an inventory mismatch.", answer: "I ran a cycle count, found mislabeled bins and retrained the team.", answered_at: ct(-1, 19, 5), score: 80, feedback: { feedback: "Clear steps.", strengths: ["Root cause"], improvements: ["Quantify the improvement"] }, graded_at: ct(-1, 19, 6) },
      { session_id: ongoing.id, seeker_id: daniel, position: 2, question: "How do you train new team members?", answer: "I pair them with an experienced lead for two weeks.", answered_at: ct(-1, 19, 10) },
      { session_id: ongoing.id, seeker_id: daniel, position: 3, question: "Why do you want this role?" },
    ]),
  );
  const danielShare = must(
    "daniel resume share",
    await db.from("resume_shares").insert({ resume_id: resumeIds["daniel-kim"], seeker_id: daniel, expires_at: ct(30, 12), view_count: 2, last_viewed_at: ct(-1, 10) }).select("id").single(),
  );
  check(
    "daniel share comments",
    await db.from("resume_share_comments").insert([
      { share_id: danielShare.id, seeker_id: daniel, author_name: "Career coach", body: "Mention how many people you supervised.", is_resolved: false },
      { share_id: danielShare.id, seeker_id: daniel, author_name: "Career coach", body: "Move your certifications near the top.", is_resolved: true },
    ]),
  );
  const share = must("resume share", await db.from("resume_shares").insert({ resume_id: resumeIds["priya-shah"], seeker_id: seekers["priya-shah"], view_count: 3, last_viewed_at: ct(-1, 14) }).select("id").single());
  check(
    "share comment",
    await db.from("resume_share_comments").insert({ share_id: share.id, seeker_id: seekers["priya-shah"], author_name: "Mentor", body: "Lead your summary with the size of teams you supported." }),
  );
  check(
    "learning content",
    await db.from("learning_content").insert([
      { slug: "demo-resume-basics", kind: "lesson", title: "Resume basics", summary: "What recruiters look for in the first six seconds.", body: "Start with a summary, then results with numbers.", tags: ["resume"], audience: "seeker", is_published: true, is_premium: false, position: 1, created_by: staffId },
      { slug: "demo-star-answers", kind: "guide", title: "Answering with STAR", summary: "Situation, task, action, result.", body: "Use one story per answer.", tags: ["interview"], audience: "seeker", is_published: true, is_premium: false, position: 2, created_by: staffId },
      { slug: "demo-cover-letter-template", kind: "template", title: "Cover letter template", summary: "A short, editable letter.", body: "Dear [name], ...", tags: ["cover letter"], audience: "seeker", is_published: true, is_premium: true, position: 3, created_by: staffId },
      { slug: "demo-salary-talk", kind: "video", title: "Talking about salary", summary: "A short walkthrough.", url: "https://example.com/videos/salary", tags: ["offer"], audience: "all", is_published: true, is_premium: false, position: 4, created_by: staffId },
      { slug: "demo-draft-lesson", kind: "lesson", title: "Your first 90 days", summary: "Still being written.", body: "Draft.", tags: ["onboarding"], audience: "seeker", is_published: false, is_premium: false, position: 5, created_by: staffId },
      { slug: "demo-writing-job-orders", kind: "guide", title: "Writing a clear job order", summary: "Get better candidates faster.", body: "List must-have skills separately.", tags: ["hiring"], audience: "client", is_published: true, is_premium: false, position: 1, created_by: staffId },
    ]),
  );
  const lesson = must("find lesson", await db.from("learning_content").select("id").eq("slug", "demo-resume-basics").single());
  check(
    "learning progress",
    await db.from("learning_progress").insert([
      { user_id: seekers["priya-shah"], content_id: lesson.id, completed_at: ct(-2, 20) },
      { user_id: daniel, content_id: lesson.id, completed_at: ct(-3, 20) },
    ]),
  );

  // Plans: trigger gives every seeker the free plan. Priya is premium for demos.
  check("premium plan", await db.from("subscriptions").update({ plan: "premium" }).eq("seeker_id", seekers["priya-shah"]));
  const starter = must(
    "coaching package",
    await db
      .from("coaching_packages")
      .insert({ slug: "demo-interview-coaching", title: "Interview coaching", description: "One practice interview with feedback.", price_cents: 15000, session_count: 1, is_published: true })
      .select("id")
      .single(),
  );
  check(
    "coaching request",
    await db.from("coaching_sessions").insert({ seeker_id: seekers["daniel-kim"], package_id: starter.id, seeker_note: "Help me prepare for warehouse lead interviews." }),
  );
  check(
    "more coaching",
    await db.from("coaching_sessions").insert([
      { seeker_id: seekers["priya-shah"], package_id: starter.id, coach_id: staffId, status: "scheduled", scheduled_at: ct(3, 13), seeker_note: "Final round practice." },
      { seeker_id: seekers["aisha-bello"], package_id: starter.id, coach_id: staffId, status: "completed", scheduled_at: ct(-7, 13), seeker_note: null },
      { seeker_id: seekers["hana-sato"], package_id: starter.id, coach_id: null, status: "cancelled", scheduled_at: null, seeker_note: null },
    ]),
  );
  // Some usage so the plans screen has numbers. Mock interview stays unused because the free plan allows one.
  for (const [slug, tool, times] of [["daniel-kim", "job_match", 2], ["daniel-kim", "cover_letter", 1], ["daniel-kim", "outreach", 1], ["priya-shah", "resume_score", 4], ["priya-shah", "mock_interview", 2]] as const) {
    for (let i = 0; i < times; i++) {
      check(`usage ${slug}/${tool}`, await db.schema("api").rpc("server_consume_ai_usage", { p_seeker_id: seekers[slug], p_tool: tool }));
    }
  }
  const danielRewrite = await db.schema("api").rpc("server_create_rewrite", {
    p_seeker_id: seekers["daniel-kim"],
    p_resume_id: resumeIds["daniel-kim"],
    p_original_bullet: "Helped with weekly inventory counts",
    p_target_title: "Warehouse Lead",
    p_rewrite_text: "Ran weekly cycle counts across 1,200 bins and kept inventory accuracy above 98%.",
    p_rationale: "Names the scope and the result.",
  });
  if (danielRewrite.error) throw new Error(`daniel rewrite: ${danielRewrite.error.message}`);
  const lockedRewrite = await db.schema("api").rpc("server_create_rewrite", {
    p_seeker_id: seekers["daniel-kim"],
    p_resume_id: resumeIds["daniel-kim"],
    p_original_bullet: "Trained new workers",
    p_target_title: "Warehouse Lead",
    p_rewrite_text: "Trained eight new hires on forklift safety and WMS picking.",
    p_rationale: "States the output.",
  });
  if (lockedRewrite.error) throw new Error(`locked rewrite: ${lockedRewrite.error.message}`);
  // Daniel is on the free plan with 5 included rewrites. Force one pending row so the lock is visible in demos.
  const pendingId = lockedRewrite.data?.[0]?.purchase_id;
  if (pendingId && !lockedRewrite.data?.[0]?.locked) {
    check(
      "lock demo rewrite",
      await db.from("rewrite_purchases").update({ status: "pending", amount_cents: 100, unlocked_at: null }).eq("id", pendingId),
    );
  }

  check(
    "demo tasks",
    await db.from("tasks").insert([
      {
        created_by: staffId,
        assigned_to: staffId,
        related_seeker_id: seekers["aisha-bello"],
        related_client_id: clients.acme,
        related_job_order_id: orders["wh-lead"].id,
        title: "Prepare Aisha Bello for the Warehouse Lead interview",
        description: "Review the redacted resume and confirm the interview time with Acme.",
        priority: "high",
        status: "pending",
        due_date: dateCt(2),
      },
      {
        created_by: staffId,
        assigned_to: staffId,
        related_seeker_id: null,
        related_client_id: clients.globex,
        related_job_order_id: orders["hr-gen"].id,
        title: "Send the next Globex candidate for review",
        description: null,
        priority: "normal",
        status: "in_progress",
        due_date: dateCt(1),
      },
      {
        created_by: devAdmin,
        assigned_to: staffId,
        related_seeker_id: seekers["sam-whitaker"],
        related_client_id: null,
        related_job_order_id: orders.forklift.id,
        title: "Redact Sam Whitaker's resume",
        description: null,
        priority: "normal",
        status: "pending",
        due_date: dateCt(-1),
      },
      {
        created_by: staffId,
        assigned_to: staffId,
        related_seeker_id: null,
        related_client_id: clients.initech,
        related_job_order_id: orders["ap-spec"].id,
        title: "Confirm the Initech start date",
        description: null,
        priority: "low",
        status: "done",
        due_date: dateCt(-30),
      },
    ]),
  );

  check(
    "notification preferences",
    await db.from("notification_preferences").insert({ user_id: seekers["priya-shah"], muted_events: ["reminder"], email_events: ["interview", "message"] }),
  );

  check(
    "notifications",
    await db.from("notifications").insert([
      { user_id: devAdmin, title: "Employer said yes", body: "Globex Health wants to interview a candidate for HR Generalist.", type: "action", link: "/staff", is_read: false, created_at: ct(0, 8, 40) },
      { user_id: devAdmin, title: "New chat message", body: "Priya Shah: Hi Bria, quick question about my interview.", type: "info", link: "/staff", is_read: false, created_at: ct(0, 9, 5) },
      { user_id: devAdmin, title: "Invoice overdue", body: "Globex Health timesheet invoice is 3 days past due.", type: "warning", link: "/admin/hires", is_read: false, created_at: ct(-1, 16) },
      { user_id: devAdmin, title: "Hire recorded", body: "Warehouse Lead at Acme Logistics.", type: "success", link: "/admin/hires", is_read: true, created_at: ct(-4, 15) },
    ]),
  );

  console.log(
    `Seeded ${SEEKERS.length} seekers, ${CLIENTS.length} employers, 1 staff, ${orderSpecs.length} job orders, ${appSpecs.length} applications, ${interviewSpecs.length} interviews, ${hires.length} placements, ${messageCount} messages.`,
  );
}

const args = new Set(process.argv.slice(2));
await reset();
if (!args.has("--reset")) await seed();
