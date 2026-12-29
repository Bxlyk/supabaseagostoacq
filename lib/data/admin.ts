import "server-only";
import { isMissingSchema } from "@/lib/actions/result";
import { isId, oneOf, text } from "@/lib/actions/validate";
import { APP_ROLES } from "@/lib/auth/roles";
import { PAGE_LIMIT, STAFF, allRows, loader, one, people, person, rows, stop, type Db } from "@/lib/data/shared";

const ASSESSMENT_TYPES = ["skills", "problem_solving", "critical_thinking"] as const;
const COACHING_STATUSES = ["requested", "scheduled", "completed", "cancelled"] as const;

/** FE-056: paged user list with search by name or email. */
export async function loadUsers(filter: { role?: string | null; query?: string | null; page?: number; pageSize?: number } = {}) {
  return loader(["admin"], "Could not load users.", async (db) => {
    const role = filter?.role || null;
    if (role && !oneOf(APP_ROLES, role)) stop("Pick a role.");
    const pageSize = Math.min(Math.max(Math.round(Number(filter?.pageSize) || 50), 1), 200);
    const page = Math.max(Math.round(Number(filter?.page) || 1), 1);
    const q = (text(filter?.query, 80) ?? "").replace(/[%_,()*\\"]/g, " ").trim();
    let query = db
      .from("profiles")
      .select("id, full_name, email, role, phone, location, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id")
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (role) query = query.eq("role", role);
    if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`);
    const result = await query;
    const users = rows(result);
    const map = await people(db, users.map((u) => u.id));
    return {
      page,
      pageSize,
      total: result.count ?? users.length,
      users: users.map((u) => ({ ...u, candidateCode: map.get(u.id)?.candidateCode ?? null, company: map.get(u.id)?.company ?? null })),
    };
  });
}

async function roleHistory(db: Db, userId: string | null) {
  let q = db.from("role_changes").select("*").order("created_at", { ascending: false }).limit(200);
  if (userId) q = q.eq("user_id", userId);
  const list = rows(await q);
  const map = await people(db, list.flatMap((c) => [c.user_id, c.changed_by]));
  return list.map((c) => ({ ...c, user: person(map, c.user_id), changedBy: person(map, c.changed_by) }));
}

export async function loadRoleHistory(userId?: string | null) {
  return loader(["admin"], "Could not load role changes.", async (db) => {
    if (userId && !isId(userId)) stop("User not found.");
    return roleHistory(db, userId || null);
  });
}

/** Deactivated accounts and the invite / access log. `available` is false until that migration is applied. */
export async function loadAccountAccess(userId?: string | null) {
  return loader(["admin"], "Could not load account access.", async (db) => {
    if (userId && !isId(userId)) stop("User not found.");
    let q = db.from("account_events").select("*").order("created_at", { ascending: false }).limit(100);
    if (userId) q = q.eq("user_id", userId);
    const events = await q;
    if (isMissingSchema(events.error)) return { available: false, deactivated: {} as Record<string, string>, events: [] };
    const list = rows(events);
    const [off, map] = await Promise.all([
      allRows((from, to) => {
        let d = db.from("profiles").select("id, deactivated_at").not("deactivated_at", "is", null).order("id").range(from, to);
        if (userId) d = d.eq("id", userId);
        return d;
      }),
      people(db, list.flatMap((e) => [e.user_id, e.changed_by])),
    ]);
    const deactivated: Record<string, string> = {};
    for (const p of off) if (p.deactivated_at) deactivated[p.id] = p.deactivated_at;
    return {
      available: true,
      deactivated,
      events: list.map((e) => ({ ...e, user: person(map, e.user_id), changedBy: person(map, e.changed_by) })),
    };
  });
}

/** FE-056: one user with the profile for their role. Staff can open seeker and employer details. */
export async function loadUser(userId: string) {
  return loader(STAFF, "Could not load the user.", async (db, me) => {
    if (!isId(userId)) stop("User not found.");
    const profile = one(await db.from("profiles").select("*").eq("id", userId).maybeSingle(), "User not found.");
    const history = me.role === "admin" ? await roleHistory(db, userId) : [];
    const thread = rows(await db.from("message_threads").select("id, awaiting_reply, last_message_at").eq("owner_id", userId).limit(1).maybeSingle());

    if (profile.role === "seeker") {
      const [seeker, subscription, applications, resumes, assessments, plan] = await Promise.all([
        db.from("seeker_profiles").select("candidate_code, desired_title, desired_salary_min, desired_salary_max, job_type_preference, skills, experience_years, education, linkedin_url, onboarding_complete, ai_resume_score, ai_resume_grade, redacted_resume_text, redacted_resume_path").eq("id", userId).maybeSingle(),
        db.from("subscriptions").select("plan, status, current_period_end").eq("seeker_id", userId).maybeSingle(),
        db.from("applications").select("id, job_order_id, job_title, company, status, applied_at, status_changed_at").eq("seeker_id", userId).order("status_changed_at", { ascending: false }).limit(100),
        db.from("resumes").select("id, title, source, is_primary, ai_score, ai_grade, file_name, updated_at").eq("seeker_id", userId).order("updated_at", { ascending: false }),
        db.from("assessments").select("id, type, status, score, submitted_at").eq("seeker_id", userId).order("started_at", { ascending: false }).limit(20),
        db.from("search_plans").select("stage, target_title, target_location, target_date").eq("seeker_id", userId).maybeSingle(),
      ]);
      const s = rows(seeker);
      let seekerProfile = null;
      if (s) {
        const { redacted_resume_path: path, ...rest } = s;
        seekerProfile = { ...rest, hasRedactedFile: Boolean(path) };
      }
      return {
        kind: "seeker" as const,
        profile,
        thread,
        roleHistory: history,
        seeker: seekerProfile,
        subscription: rows(subscription),
        searchPlan: rows(plan),
        applications: rows(applications),
        resumes: rows(resumes),
        assessments: rows(assessments),
      };
    }
    if (profile.role === "client") {
      const [client, jobs, invoices] = await Promise.all([
        db.from("client_profiles").select("*").eq("id", userId).maybeSingle(),
        db.from("job_orders").select("id, title, status, openings, openings_filled, created_at").eq("client_id", userId).order("created_at", { ascending: false }).limit(100),
        db.from("invoices").select("id, invoice_number, amount, status, due_date").eq("client_id", userId).order("created_at", { ascending: false }).limit(50),
      ]);
      const c = rows(client);
      const map = await people(db, [c?.assigned_staff_id]);
      return {
        kind: "client" as const,
        profile,
        thread,
        roleHistory: history,
        client: c,
        recruiter: person(map, c?.assigned_staff_id),
        jobOrders: rows(jobs),
        invoices: rows(invoices),
      };
    }
    return { kind: "team" as const, profile, thread, roleHistory: history };
  });
}

// ---------------------------------------------------------------------------
// Assessment bank
// ---------------------------------------------------------------------------

export async function loadAssessmentBank(type?: string | null) {
  return loader(STAFF, "Could not load the question bank.", async (db) => {
    if (type && !oneOf(ASSESSMENT_TYPES, type)) stop("Pick an assessment.");
    const [questions, waiting, recentRes] = await Promise.all([
      db.schema("api").rpc("staff_assessment_questions", { p_type: type || undefined }),
      db.from("assessments").select("id, seeker_id, type, status, submitted_at").eq("status", "submitted").order("submitted_at").limit(100),
      db.from("assessments").select("id, seeker_id, type, status, score, started_at, submitted_at").order("started_at", { ascending: false }).limit(100),
    ]);
    const pending = rows(waiting);
    const recent = rows(recentRes);
    const map = await people(db, [...pending, ...recent].map((a) => a.seeker_id));
    return {
      questions: rows(questions) ?? [],
      awaitingGrading: pending.map((a) => ({ ...a, candidate: person(map, a.seeker_id) })),
      recent: recent.map((a) => ({ ...a, candidate: person(map, a.seeker_id) })),
    };
  });
}

export async function loadStaffAssessment(assessmentId: string) {
  return loader(STAFF, "Could not load the assessment.", async (db) => {
    if (!isId(assessmentId)) stop("Assessment not found.");
    const assessment = one(
      await db.from("assessments").select("id, seeker_id, type, status, score, points, max_points, ai_feedback, started_at, submitted_at, scored_at").eq("id", assessmentId).maybeSingle(),
      "Assessment not found.",
    );
    const [detail, map] = await Promise.all([db.schema("api").rpc("staff_assessment_detail", { p_assessment_id: assessmentId }), people(db, [assessment.seeker_id])]);
    return { assessment, candidate: person(map, assessment.seeker_id), questions: rows(detail) ?? [] };
  });
}

// ---------------------------------------------------------------------------
// Coaching and learning content for staff
// ---------------------------------------------------------------------------

export async function loadStaffCoaching(filter: { status?: string | null } = {}) {
  return loader(STAFF, "Could not load coaching.", async (db) => {
    const status = filter?.status || null;
    if (status && !oneOf(COACHING_STATUSES, status)) stop("Pick a status.");
    let q = db.from("coaching_sessions").select("*").order("created_at", { ascending: false }).limit(PAGE_LIMIT);
    if (status) q = q.eq("status", status);
    const [sessionsRes, packagesRes] = await Promise.all([q, db.from("coaching_packages").select("*").order("price_cents")]);
    const sessions = rows(sessionsRes);
    const packages = rows(packagesRes);
    const titles = new Map(packages.map((p) => [p.id, p.title]));
    const map = await people(db, sessions.flatMap((s) => [s.seeker_id, s.coach_id]));
    return {
      packages,
      sessions: sessions.map((s) => ({
        ...s,
        seeker: person(map, s.seeker_id),
        coach: person(map, s.coach_id),
        packageTitle: s.package_id ? (titles.get(s.package_id) ?? null) : null,
      })),
    };
  });
}

export async function loadStaffLearningContent() {
  return loader(STAFF, "Could not load learning content.", async (db) =>
    rows(await db.from("learning_content").select("*").order("position").order("title").limit(PAGE_LIMIT)),
  );
}
