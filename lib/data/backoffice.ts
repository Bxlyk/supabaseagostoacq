import "server-only";
import { isDate, isId, isOptionalId, oneOf, text, timestamp } from "@/lib/actions/validate";
import { PAGE_LIMIT, STAFF, allRows, loader, one, people, person, rows, stop, unique, type Db } from "@/lib/data/shared";
import type { Tables } from "@/lib/supabase/database.types";

const JOB_ORDER_STATUSES = ["received", "sourcing", "interviewing", "filled", "closed", "cancelled"] as const;
const APPLICATION_STATUSES = ["applied", "reviewing", "interview", "offer", "hired", "declined", "withdrawn"] as const;
const REVIEW_DECISIONS = ["pending", "yes", "no", "withdrawn"] as const;
const TASK_STATUSES = ["pending", "in_progress", "done", "cancelled"] as const;
const TIMESHEET_STATUSES = ["draft", "submitted", "approved", "rejected", "billed"] as const;
const INVOICE_STATUSES = ["draft", "sent", "paid", "overdue", "cancelled"] as const;
const PLACEMENT_STATUSES = ["started", "did_not_start", "left_during_guarantee", "converted", "ended"] as const;

function needId(id: unknown, missing: string): string {
  if (!isId(id)) stop(missing);
  return id;
}

function optionalId(id: unknown): string | null {
  if (!isOptionalId(id)) stop("That filter is not valid.");
  return (id as string) || null;
}

function optionalOneOf<T extends string>(list: readonly T[], value: unknown): T | null {
  if (value == null || value === "") return null;
  if (!oneOf(list, value)) stop("That filter is not valid.");
  return value;
}

async function jobTitles(db: Db, ids: Array<string | null | undefined>) {
  const list = unique(ids);
  const out = new Map<string, { id: string; title: string; client_id: string; status: string | null }>();
  for (let i = 0; i < list.length; i += 100) {
    const found = rows(await db.from("job_orders").select("id, title, client_id, status").in("id", list.slice(i, i + 100)));
    for (const j of found) out.set(j.id, j);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Pickers
// ---------------------------------------------------------------------------

/** Staff and admins for recruiter, coach and assignee pickers. */
export async function loadStaffOptions() {
  return loader(STAFF, "Could not load the team.", async (db) => {
    const team = rows(await db.from("profiles").select("id, full_name, email, role").in("role", ["staff", "admin"]).order("full_name"));
    return team.map((p) => ({ id: p.id, name: p.full_name?.trim() || p.email, email: p.email, role: p.role }));
  });
}

/** Employers for job order, invoice and task pickers. */
export async function loadEmployerOptions() {
  return loader(STAFF, "Could not load employers.", async (db) => {
    const owners = await allRows((a, b) => db.from("profiles").select("id, full_name, email").eq("role", "client").order("id").range(a, b));
    const clients = await allRows((a, b) => db.from("client_profiles").select("id, company_name, assigned_staff_id, billing_email").order("id").range(a, b));
    const byId = new Map(clients.map((c) => [c.id, c]));
    return owners
      .map((p) => {
        const c = byId.get(p.id);
        return {
          id: p.id,
          company: c?.company_name?.trim() || p.full_name?.trim() || p.email,
          contactName: p.full_name,
          email: p.email,
          billingEmail: c?.billing_email ?? null,
          assignedStaffId: c?.assigned_staff_id ?? null,
        };
      })
      .sort((x, y) => x.company.localeCompare(y.company));
  });
}

/** Job orders for task and invoice pickers. */
export async function loadJobOrderOptions() {
  return loader(STAFF, "Could not load job orders.", async (db) => {
    const jobs = await allRows((a, b) => db.from("job_orders").select("id, title, client_id, status").order("created_at", { ascending: false }).order("id").range(a, b), 1000);
    const map = await people(db, jobs.map((j) => j.client_id));
    return jobs.map((j) => {
      const employer = person(map, j.client_id);
      return { id: j.id, title: j.title, clientId: j.client_id, status: j.status, company: employer?.company || employer?.name || "Client" };
    });
  });
}

/** Seekers matching a name, email or candidate code, for pickers. */
export async function searchSeekers(query: string) {
  return loader(STAFF, "Could not search candidates.", async (db) => {
    const q = (text(query, 80) ?? "").replace(/[%_,()*\\"]/g, " ").trim();
    let profileQuery = db.from("profiles").select("id, full_name, email").eq("role", "seeker").order("full_name").limit(25);
    if (q) profileQuery = profileQuery.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`);
    const [found, byCode] = await Promise.all([
      profileQuery,
      q ? db.from("seeker_profiles").select("id").ilike("candidate_code", `%${q}%`).limit(10) : Promise.resolve({ data: [], error: null }),
    ]);
    const ids = unique([...rows(byCode).map((s) => s.id), ...rows(found).map((p) => p.id)]);
    const map = await people(db, ids);
    return ids.flatMap((id) => {
      const p = map.get(id);
      return p?.role === "seeker" ? [p] : [];
    });
  });
}

// ---------------------------------------------------------------------------
// Job orders and pipeline (FE-050, FE-051)
// ---------------------------------------------------------------------------

export type JobOrderFilter = { status?: string | null; clientId?: string | null; assignedStaffId?: string | null };

export async function loadStaffJobOrders(filter: JobOrderFilter = {}) {
  return loader(STAFF, "Could not load job orders.", async (db) => {
    const status = optionalOneOf(JOB_ORDER_STATUSES, filter?.status);
    const clientId = optionalId(filter?.clientId);
    const staffId = optionalId(filter?.assignedStaffId);
    const jobs = await allRows((a, b) => {
      let q = db
        .from("job_orders")
        .select("id, client_id, title, job_type, location, status, urgency, openings, openings_filled, pay_min, pay_max, pay_period, start_date, assigned_staff_id, created_at, status_changed_at, cancelled_reason");
      if (status) q = q.eq("status", status);
      if (clientId) q = q.eq("client_id", clientId);
      if (staffId) q = q.eq("assigned_staff_id", staffId);
      return q.order("created_at", { ascending: false }).order("id").range(a, b);
    }, 2000);
    const ids = jobs.map((j) => j.id);
    const counts = new Map<string, { applicants: number; pendingReviews: number }>();
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      const [apps, reviews] = await Promise.all([
        allRows((a, b) => db.from("applications").select("job_order_id").in("job_order_id", chunk).order("id").range(a, b)),
        allRows((a, b) => db.from("candidate_reviews").select("job_order_id").in("job_order_id", chunk).eq("decision", "pending").order("id").range(a, b)),
      ]);
      for (const id of chunk) counts.set(id, { applicants: 0, pendingReviews: 0 });
      for (const a of apps) if (a.job_order_id) counts.get(a.job_order_id)!.applicants += 1;
      for (const r of reviews) counts.get(r.job_order_id)!.pendingReviews += 1;
    }
    const map = await people(db, jobs.flatMap((j) => [j.client_id, j.assigned_staff_id]));
    return jobs.map((j) => ({ ...j, employer: person(map, j.client_id), recruiter: person(map, j.assigned_staff_id), ...counts.get(j.id)! }));
  });
}

async function pipelineRows(db: Db, filter: { jobOrderId?: string | null; status?: string | null }) {
  let q = db
    .from("applications")
    .select("id, seeker_id, job_order_id, job_match_id, job_title, company, status, applied_at, status_changed_at, notes")
    .not("job_order_id", "is", null)
    .order("status_changed_at", { ascending: false })
    .limit(PAGE_LIMIT);
  if (filter.jobOrderId) q = q.eq("job_order_id", filter.jobOrderId);
  if (filter.status) q = q.eq("status", filter.status);
  const apps = rows(await q);
  const ids = apps.map((a) => a.id);
  const reviews = new Map<string, { id: string; application_id: string; decision: string | null; recruiter_note: string | null; client_note_to_bria: string | null; reviewed_at: string | null; created_at: string | null }>();
  const notes = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const [r, n] = await Promise.all([
      db.from("candidate_reviews").select("id, application_id, decision, recruiter_note, client_note_to_bria, reviewed_at, created_at").in("application_id", chunk),
      db.from("application_staff_notes").select("application_id, notes").in("application_id", chunk),
    ]);
    for (const row of rows(r)) reviews.set(row.application_id, row);
    for (const row of rows(n)) notes.set(row.application_id, row.notes);
  }

  const matches = new Map<string, { match_percentage: number | null; qualification_tag: string | null }>();
  const jobIds = unique(apps.map((a) => a.job_order_id));
  for (let i = 0; i < jobIds.length; i += 50) {
    const found = await allRows((a, b) =>
      db.from("job_matches").select("seeker_id, job_order_id, match_percentage, qualification_tag").in("job_order_id", jobIds.slice(i, i + 50)).order("id").range(a, b),
    );
    for (const m of found) matches.set(`${m.seeker_id}:${m.job_order_id}`, m);
  }
  const jobs = await jobTitles(db, jobIds);
  const map = await people(db, [...apps.map((a) => a.seeker_id), ...[...jobs.values()].map((j) => j.client_id)]);
  return apps.map((a) => {
    const m = matches.get(`${a.seeker_id}:${a.job_order_id}`);
    const job = a.job_order_id ? jobs.get(a.job_order_id) : undefined;
    return {
      ...a,
      jobTitle: job?.title ?? a.job_title,
      employer: person(map, job?.client_id),
      candidate: person(map, a.seeker_id),
      review: reviews.get(a.id) ?? null,
      staffNote: notes.get(a.id) ?? null,
      matchPercentage: m?.match_percentage ?? null,
      qualificationTag: m?.qualification_tag ?? null,
    };
  });
}

/** `/staff/job-orders/<id>`: the order, its pipeline and matched seekers who have not applied. */
export async function loadStaffJobOrder(jobOrderId: string) {
  return loader(STAFF, "Could not load the job order.", async (db) => {
    const id = needId(jobOrderId, "Job order not found.");
    const job = one(await db.from("job_orders").select("*").eq("id", id).maybeSingle(), "Job order not found.");
    const [pipeline, matchesRes, placementsRes, interviewsRes] = await Promise.all([
      pipelineRows(db, { jobOrderId: id }),
      db.from("job_matches").select("id, seeker_id, match_percentage, qualification_tag, must_have_hits, missing_keywords").eq("job_order_id", id).order("match_percentage", { ascending: false }).limit(100),
      db.from("placements").select("id, seeker_id, status, hire_date, start_date").eq("job_order_id", id),
      db.from("interviews").select("id, seeker_id, scheduled_at, status").eq("job_order_id", id).order("scheduled_at", { ascending: false }).limit(100),
    ]);
    const applied = new Set(pipeline.map((p) => p.seeker_id));
    const matches = rows(matchesRes).filter((m) => !applied.has(m.seeker_id));
    const placements = rows(placementsRes);
    const interviews = rows(interviewsRes);
    const map = await people(db, [job.client_id, job.assigned_staff_id, ...matches.map((m) => m.seeker_id), ...placements.map((p) => p.seeker_id), ...interviews.map((i) => i.seeker_id)]);
    return {
      jobOrder: { ...job, employer: person(map, job.client_id), recruiter: person(map, job.assigned_staff_id) },
      pipeline,
      matches: matches.map((m) => ({ ...m, candidate: person(map, m.seeker_id) })),
      placements: placements.map((p) => ({ ...p, candidate: person(map, p.seeker_id) })),
      interviews: interviews.map((i) => ({ ...i, candidate: person(map, i.seeker_id) })),
    };
  });
}

export async function loadPipeline(filter: { jobOrderId?: string | null; status?: string | null } = {}) {
  return loader(STAFF, "Could not load the pipeline.", async (db) =>
    pipelineRows(db, { jobOrderId: optionalId(filter?.jobOrderId), status: optionalOneOf(APPLICATION_STATUSES, filter?.status) }),
  );
}

export async function loadReviews(filter: { decision?: string | null; clientId?: string | null } = {}) {
  return loader(STAFF, "Could not load reviews.", async (db) => {
    const decision = optionalOneOf(REVIEW_DECISIONS, filter?.decision);
    const clientId = optionalId(filter?.clientId);
    let q = db.from("candidate_reviews").select("*").order("created_at", { ascending: false }).limit(PAGE_LIMIT);
    if (decision) q = q.eq("decision", decision);
    if (clientId) q = q.eq("client_id", clientId);
    const list = rows(await q);
    const [map, jobs] = await Promise.all([people(db, list.flatMap((r) => [r.seeker_id, r.client_id])), jobTitles(db, list.map((r) => r.job_order_id))]);
    return list.map((r) => ({ ...r, candidate: person(map, r.seeker_id), employer: person(map, r.client_id), jobTitle: jobs.get(r.job_order_id)?.title ?? null }));
  });
}

async function applicationDetail(db: Db, applicationId: string, known?: Tables<"candidate_reviews">) {
  const app = known
    ? rows(await db.from("applications").select("*").eq("id", applicationId).maybeSingle())
    : one(await db.from("applications").select("*").eq("id", applicationId).maybeSingle(), "Application not found.");
  const seekerId = known?.seeker_id ?? app!.seeker_id;
  const jobOrderId = known?.job_order_id ?? app?.job_order_id ?? null;
  const [jobRes, seeker, match, note, interviews, reviewRes, contact, resume, history] = await Promise.all([
    jobOrderId ? db.from("job_orders").select("id, client_id, title, status, location, job_type, required_skills, assigned_staff_id").eq("id", jobOrderId).maybeSingle() : Promise.resolve({ data: null, error: null }),
    db.from("seeker_profiles").select("candidate_code, skills, desired_title, experience_years, redacted_resume_text, redacted_resume_path, ai_resume_score").eq("id", seekerId).maybeSingle(),
    jobOrderId
      ? db.from("job_matches").select("match_percentage, qualification_tag, why_qualified, why_not_qualified, must_have_hits, missing_keywords").eq("seeker_id", seekerId).eq("job_order_id", jobOrderId).maybeSingle()
      : app?.job_match_id
        ? db.from("job_matches").select("match_percentage, qualification_tag, why_qualified, why_not_qualified, must_have_hits, missing_keywords").eq("id", app.job_match_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    db.from("application_staff_notes").select("notes, updated_at").eq("application_id", applicationId).maybeSingle(),
    db.from("interviews").select("*").eq("application_id", applicationId).order("scheduled_at", { ascending: false }),
    known ? Promise.resolve({ data: known, error: null }) : db.from("candidate_reviews").select("*").eq("application_id", applicationId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("profiles").select("phone").eq("id", seekerId).maybeSingle(),
    db.from("resumes").select("id, title, ai_score, file_path").eq("seeker_id", seekerId).eq("is_primary", true).maybeSingle(),
    db.from("application_status_history").select("id, from_status, to_status, changed_at").eq("application_id", applicationId).order("changed_at", { ascending: false }),
  ]);
  const job = rows(jobRes);
  const clientId = known?.client_id ?? job?.client_id ?? null;
  const map = await people(db, [seekerId, clientId]);
  const profile = rows(seeker);
  let shown = null;
  if (profile) {
    const { redacted_resume_path: redactedPath, ...rest } = profile;
    shown = { ...rest, hasRedactedFile: Boolean(redactedPath) };
  }
  const primary = rows(resume);
  return {
    review: rows(reviewRes),
    candidate: person(map, seekerId),
    phone: rows(contact)?.phone ?? null,
    employer: person(map, clientId),
    application: app,
    jobOrder: job,
    profile: shown,
    match: rows(match),
    staffNote: rows(note)?.notes ?? null,
    interviews: rows(interviews),
    resume: primary ? { id: primary.id, title: primary.title, ai_score: primary.ai_score, hasFile: Boolean(primary.file_path) } : null,
    history: rows(history),
  };
}

/** `/staff/pipeline/<id>`. */
export async function loadStaffApplication(applicationId: string) {
  return loader(STAFF, "Could not load this application.", async (db) => applicationDetail(db, needId(applicationId, "Application not found.")));
}

/** `/staff/reviews/<id>`. */
export async function loadReview(reviewId: string) {
  return loader(STAFF, "Could not load the review.", async (db) => {
    const id = needId(reviewId, "Review not found.");
    const review = one(await db.from("candidate_reviews").select("*").eq("id", id).maybeSingle(), "Review not found.");
    return { ...(await applicationDetail(db, review.application_id, review)), review };
  });
}

// ---------------------------------------------------------------------------
// Interviews (FE-052)
// ---------------------------------------------------------------------------

/** Interviews between two instants (inclusive start, exclusive end). */
export async function loadInterviewCalendar(range: { from: string; to: string; clientId?: string | null; includeCancelled?: boolean }) {
  return loader(STAFF, "Could not load interviews.", async (db) => {
    const from = timestamp(range?.from);
    const to = timestamp(range?.to);
    if (!from || !to || to <= from) stop("Pick a date range.");
    if (Date.parse(to) - Date.parse(from) > 400 * 86_400_000) stop("Pick a range of up to 400 days.");
    const clientId = optionalId(range.clientId);
    const list = await allRows((a, b) => {
      let q = db.from("interviews").select("*").gte("scheduled_at", from).lt("scheduled_at", to);
      if (clientId) q = q.eq("client_id", clientId);
      if (!range.includeCancelled) q = q.neq("status", "cancelled");
      return q.order("scheduled_at").order("id").range(a, b);
    }, 2000);
    const appIds = unique(list.map((i) => i.application_id));
    const apps = new Map<string, { job_title: string; company: string; status: string | null }>();
    for (let i = 0; i < appIds.length; i += 100) {
      for (const a of rows(await db.from("applications").select("id, job_title, company, status").in("id", appIds.slice(i, i + 100)))) apps.set(a.id, a);
    }
    const map = await people(db, list.flatMap((i) => [i.seeker_id, i.client_id, i.created_by]));
    return list.map((i) => ({
      ...i,
      jobTitle: apps.get(i.application_id)?.job_title ?? null,
      company: apps.get(i.application_id)?.company ?? null,
      applicationStatus: apps.get(i.application_id)?.status ?? null,
      candidate: person(map, i.seeker_id),
      employer: person(map, i.client_id),
      createdBy: person(map, i.created_by),
    }));
  });
}

// ---------------------------------------------------------------------------
// Inbox (FE-053)
// ---------------------------------------------------------------------------

export async function loadStaffInbox(filter: { onlyMine?: boolean; awaitingOnly?: boolean } = {}) {
  return loader(STAFF, "Could not load the inbox.", async (db) =>
    rows(await db.schema("api").rpc("staff_inbox", { p_only_mine: filter?.onlyMine === true, p_awaiting_only: filter?.awaitingOnly === true })) ?? [],
  );
}

/** `/staff/messages/<id>`: the thread and its latest messages, oldest first. */
export async function loadStaffThread(threadId: string, options: { before?: string | null; limit?: number } = {}) {
  return loader(STAFF, "Could not load the conversation.", async (db) => {
    const id = needId(threadId, "Conversation not found.");
    const thread = one(await db.from("message_threads").select("*").eq("id", id).maybeSingle(), "Conversation not found.");
    const limit = Math.min(Math.max(Math.round(Number(options?.limit) || 100), 1), 200);
    let q = db.from("messages").select("id, sender_id, body, created_at, is_read").eq("thread_id", id).order("created_at", { ascending: false }).limit(limit + 1);
    if (options?.before) {
      const before = timestamp(options.before);
      if (!before) stop("That page is not valid.");
      q = q.lt("created_at", before);
    }
    const found = rows(await q);
    const page = found.slice(0, limit).reverse();
    const map = await people(db, [thread.owner_id, thread.assigned_staff_id, ...page.map((m) => m.sender_id)]);
    return {
      thread,
      owner: person(map, thread.owner_id),
      assignee: person(map, thread.assigned_staff_id),
      hasMore: found.length > limit,
      messages: page.map((m) => ({ ...m, fromOwner: m.sender_id === thread.owner_id, senderName: person(map, m.sender_id)?.name ?? "Unknown" })),
    };
  });
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

async function withTaskPeople<T extends { assigned_to: string | null; created_by: string | null; related_seeker_id: string | null; related_client_id: string | null; related_job_order_id: string | null }>(db: Db, list: T[]) {
  const [map, jobs] = await Promise.all([
    people(db, list.flatMap((t) => [t.assigned_to, t.created_by, t.related_seeker_id, t.related_client_id])),
    jobTitles(db, list.map((t) => t.related_job_order_id)),
  ]);
  return list.map((t) => ({
    ...t,
    assignee: person(map, t.assigned_to),
    creator: person(map, t.created_by),
    seeker: person(map, t.related_seeker_id),
    employer: person(map, t.related_client_id),
    jobTitle: t.related_job_order_id ? (jobs.get(t.related_job_order_id)?.title ?? null) : null,
  }));
}

export async function loadTasks(filter: { status?: string | null; assignedTo?: string | null } = {}) {
  return loader(STAFF, "Could not load tasks.", async (db) => {
    const status = optionalOneOf(TASK_STATUSES, filter?.status);
    const assignee = optionalId(filter?.assignedTo);
    let q = db.from("tasks").select("*").order("due_date", { ascending: true, nullsFirst: false }).limit(PAGE_LIMIT);
    if (status) q = q.eq("status", status);
    if (assignee) q = q.eq("assigned_to", assignee);
    return withTaskPeople(db, rows(await q));
  });
}

/** `/staff/tasks/<id>`. */
export async function loadTask(taskId: string) {
  return loader(STAFF, "Could not load the task.", async (db) => {
    const task = one(await db.from("tasks").select("*").eq("id", needId(taskId, "Task not found.")).maybeSingle(), "Task not found.");
    return (await withTaskPeople(db, [task]))[0];
  });
}

// ---------------------------------------------------------------------------
// Timesheets, invoices, placements (FE-054)
// ---------------------------------------------------------------------------

async function placementsById(db: Db, ids: Array<string | null | undefined>) {
  const list = unique(ids);
  const out = [];
  for (let i = 0; i < list.length; i += 100) out.push(...rows(await db.from("placements").select("*").in("id", list.slice(i, i + 100))));
  return new Map(out.map((p) => [p.id, p]));
}

export async function loadStaffTimesheets(filter: { status?: string | null; clientId?: string | null; from?: string | null; to?: string | null } = {}) {
  return loader(STAFF, "Could not load timesheets.", async (db) => {
    const status = optionalOneOf(TIMESHEET_STATUSES, filter?.status);
    const clientId = optionalId(filter?.clientId);
    for (const d of [filter?.from, filter?.to]) if (d && !isDate(d)) stop("Pick valid dates.");

    let placementIds: string[] | null = null;
    if (clientId) {
      placementIds = rows(await db.from("placements").select("id").eq("client_id", clientId).eq("billing_type", "timesheet")).map((p) => p.id);
      if (!placementIds.length) return { timesheets: [], billable: [], placements: [] };
    }
    let q = db.from("timesheets").select("*").order("week_start", { ascending: false }).limit(PAGE_LIMIT);
    if (status) q = q.eq("status", status);
    if (placementIds) q = q.in("placement_id", placementIds);
    if (filter?.from) q = q.gte("week_start", filter.from);
    if (filter?.to) q = q.lte("week_start", filter.to);

    let activeQuery = db.from("placements").select("*").eq("billing_type", "timesheet").eq("status", "started").limit(PAGE_LIMIT);
    if (clientId) activeQuery = activeQuery.eq("client_id", clientId);
    const [listRes, activeRes, approved] = await Promise.all([
      q,
      activeQuery,
      allRows((a, b) => db.from("timesheets").select("placement_id, hours").eq("status", "approved").is("invoice_id", null).order("id").range(a, b)),
    ]);
    const list = rows(listRes);
    const active = rows(activeRes);
    const placements = await placementsById(db, [...list.map((t) => t.placement_id), ...approved.map((t) => t.placement_id)]);
    const all = [...placements.values(), ...active];
    const [map, jobs] = await Promise.all([people(db, all.flatMap((p) => [p.seeker_id, p.client_id])), jobTitles(db, all.map((p) => p.job_order_id))]);
    const describe = (p: (typeof all)[number]) => ({
      placementId: p.id,
      clientId: p.client_id,
      billRate: p.bill_rate,
      payRate: p.pay_rate,
      payPeriod: p.pay_period,
      status: p.status,
      jobTitle: jobs.get(p.job_order_id)?.title ?? null,
      candidate: person(map, p.seeker_id),
      employer: person(map, p.client_id),
    });

    const billable = new Map<string, { clientId: string; weeks: number; hours: number; amount: number; missingRate: boolean }>();
    for (const t of approved) {
      const p = placements.get(t.placement_id);
      if (!p || (clientId && p.client_id !== clientId)) continue;
      const entry = billable.get(p.client_id) ?? { clientId: p.client_id, weeks: 0, hours: 0, amount: 0, missingRate: false };
      entry.weeks += 1;
      entry.hours += t.hours;
      if (p.bill_rate == null) entry.missingRate = true;
      else entry.amount = Math.round((entry.amount + t.hours * p.bill_rate) * 100) / 100;
      billable.set(p.client_id, entry);
    }

    return {
      timesheets: list.map((t) => {
        const p = placements.get(t.placement_id);
        return { ...t, placement: p ? describe(p) : null };
      }),
      billable: [...billable.values()].map((b) => ({ ...b, employer: person(map, b.clientId) })),
      placements: active.map(describe),
    };
  });
}

const INVOICE_COLUMNS = "id, invoice_number, invoice_type, client_id, description, amount, status, due_date, sent_at, paid_at, created_at, created_by, job_order_id, placement_id, line_items";

export async function loadStaffInvoices(filter: { status?: string | null; clientId?: string | null } = {}) {
  return loader(STAFF, "Could not load invoices.", async (db) => {
    const status = optionalOneOf(INVOICE_STATUSES, filter?.status);
    const clientId = optionalId(filter?.clientId);
    let q = db.from("invoices").select(INVOICE_COLUMNS).order("created_at", { ascending: false }).limit(PAGE_LIMIT);
    if (status) q = q.eq("status", status);
    if (clientId) q = q.eq("client_id", clientId);
    const list = rows(await q);
    const [jobs, placements] = await Promise.all([jobTitles(db, list.map((i) => i.job_order_id)), placementsById(db, list.map((i) => i.placement_id))]);
    const map = await people(db, [...list.map((i) => i.client_id), ...[...placements.values()].map((p) => p.seeker_id)]);
    return list.map((i) => ({
      ...i,
      employer: person(map, i.client_id),
      jobTitle: i.job_order_id ? (jobs.get(i.job_order_id)?.title ?? null) : null,
      candidate: i.placement_id ? person(map, placements.get(i.placement_id)?.seeker_id) : null,
    }));
  });
}

export async function loadStaffInvoice(invoiceId: string) {
  return loader(STAFF, "Could not load the invoice.", async (db) => {
    const invoice = one(await db.from("invoices").select(INVOICE_COLUMNS).eq("id", needId(invoiceId, "Invoice not found.")).maybeSingle(), "Invoice not found.");
    const placement = invoice.placement_id ? (await placementsById(db, [invoice.placement_id])).get(invoice.placement_id) : undefined;
    const [map, client, timesheets, jobs] = await Promise.all([
      people(db, [invoice.client_id, invoice.created_by, placement?.seeker_id]),
      db.from("client_profiles").select("company_name, billing_email").eq("id", invoice.client_id).maybeSingle(),
      db.from("timesheets").select("id, placement_id, week_start, hours, status").eq("invoice_id", invoice.id).order("week_start"),
      jobTitles(db, [invoice.job_order_id]),
    ]);
    return {
      invoice,
      employer: person(map, invoice.client_id),
      billingEmail: rows(client)?.billing_email ?? null,
      createdBy: person(map, invoice.created_by),
      candidate: person(map, placement?.seeker_id),
      jobTitle: invoice.job_order_id ? (jobs.get(invoice.job_order_id)?.title ?? null) : null,
      timesheets: rows(timesheets),
    };
  });
}

/** Candidates an admin can mark hired, with their job order's openings. */
export async function loadHireCandidates() {
  return loader(["admin"], "Could not load candidates to hire.", async (db) => {
    const apps = rows(
      await db.from("applications").select("id, seeker_id, job_order_id, status, updated_at").not("job_order_id", "is", null).in("status", ["reviewing", "interview", "offer"]).order("updated_at", { ascending: false }).limit(PAGE_LIMIT),
    );
    const ids = unique(apps.map((a) => a.job_order_id));
    const jobs = new Map<string, { id: string; title: string; job_type: string | null; openings: number; openings_filled: number; client_id: string }>();
    for (let i = 0; i < ids.length; i += 100) {
      for (const j of rows(await db.from("job_orders").select("id, title, job_type, openings, openings_filled, client_id").in("id", ids.slice(i, i + 100)))) jobs.set(j.id, j);
    }
    const map = await people(db, [...apps.map((a) => a.seeker_id), ...[...jobs.values()].map((j) => j.client_id)]);
    return apps.map((a) => {
      const job = a.job_order_id ? (jobs.get(a.job_order_id) ?? null) : null;
      return { ...a, job, candidate: person(map, a.seeker_id), employer: person(map, job?.client_id) };
    });
  });
}

export async function loadPlacements(filter: { status?: string | null; clientId?: string | null } = {}) {
  return loader(STAFF, "Could not load placements.", async (db) => {
    const status = optionalOneOf(PLACEMENT_STATUSES, filter?.status);
    const clientId = optionalId(filter?.clientId);
    let q = db.from("placements").select("*").order("hire_date", { ascending: false }).limit(PAGE_LIMIT);
    if (status) q = q.eq("status", status);
    if (clientId) q = q.eq("client_id", clientId);
    const list = rows(await q);
    const [map, jobs] = await Promise.all([people(db, list.flatMap((p) => [p.seeker_id, p.client_id])), jobTitles(db, list.map((p) => p.job_order_id))]);
    return list.map((p) => ({ ...p, candidate: person(map, p.seeker_id), employer: person(map, p.client_id), jobTitle: jobs.get(p.job_order_id)?.title ?? null }));
  });
}

export async function loadPlacement(placementId: string) {
  return loader(STAFF, "Could not load the placement.", async (db) => {
    const placement = one(await db.from("placements").select("*").eq("id", needId(placementId, "Placement not found.")).maybeSingle(), "Placement not found.");
    const [historyRes, timesheetsRes, invoicesRes, jobs] = await Promise.all([
      db.from("placement_status_history").select("*").eq("placement_id", placement.id).order("created_at", { ascending: false }),
      db.from("timesheets").select("*").eq("placement_id", placement.id).order("week_start", { ascending: false }).limit(100),
      db.from("invoices").select(INVOICE_COLUMNS).or(placement.invoice_id ? `placement_id.eq.${placement.id},id.eq.${placement.invoice_id}` : `placement_id.eq.${placement.id}`).order("created_at", { ascending: false }),
      jobTitles(db, [placement.job_order_id]),
    ]);
    const history = rows(historyRes);
    const map = await people(db, [placement.seeker_id, placement.client_id, placement.recorded_by, ...history.map((h) => h.changed_by)]);
    return {
      placement,
      candidate: person(map, placement.seeker_id),
      employer: person(map, placement.client_id),
      recordedBy: person(map, placement.recorded_by),
      jobTitle: jobs.get(placement.job_order_id)?.title ?? null,
      history: history.map((h) => ({ ...h, changedBy: person(map, h.changed_by) })),
      timesheets: rows(timesheetsRes),
      invoices: rows(invoicesRes),
    };
  });
}
