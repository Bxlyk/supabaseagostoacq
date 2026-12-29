import "server-only";
import { isId, oneOf, timestamp } from "@/lib/actions/validate";
import { PAGE_LIMIT, loader, one, rows, stop } from "@/lib/data/shared";

// Employer screens read candidates only through the anonymized api.employer_* functions.
const EMPLOYER = ["client"] as const;
const TIMESHEET_STATUSES = ["submitted", "approved", "rejected", "billed"] as const;
const INVOICE_COLUMNS = "id, invoice_number, invoice_type, description, amount, status, due_date, sent_at, paid_at, job_order_id, line_items";
const JOB_COLUMNS = "id, title, job_type, openings, openings_filled, pay_min, pay_max, pay_period, start_date, location, requirements, description, required_skills, urgency, status, cancelled_reason, created_at, status_changed_at";

/** FE-040. */
export async function loadEmployerDashboard() {
  return loader(EMPLOYER, "Could not load your dashboard.", async (db, user) => {
    const api = db.schema("api");
    const [summary, placements, jobs, interviews, company] = await Promise.all([
      api.rpc("employer_dashboard"),
      api.rpc("employer_placements"),
      api.rpc("employer_job_orders"),
      api.rpc("employer_interviews", { p_from: new Date().toISOString() }),
      db.from("client_profiles").select("company_name, industry, company_size, website, billing_email, onboarding_complete").eq("id", user.id).maybeSingle(),
    ]);
    return {
      summary: rows(summary)?.[0] ?? null,
      placements: rows(placements) ?? [],
      jobOrders: (rows(jobs) ?? []).filter((j) => ["received", "sourcing", "interviewing"].includes(j.status)),
      upcomingInterviews: (rows(interviews) ?? []).filter((i) => i.status === "scheduled").slice(0, 5),
      company: rows(company),
    };
  });
}

export async function loadCompanyProfile() {
  return loader(EMPLOYER, "Could not load your company profile.", async (db, user) =>
    rows(await db.from("client_profiles").select("company_name, industry, company_size, website, billing_email, onboarding_complete").eq("id", user.id).maybeSingle()),
  );
}

/** FE-041. */
export async function loadEmployerJobOrders() {
  return loader(EMPLOYER, "Could not load your job orders.", async (db) => rows(await db.schema("api").rpc("employer_job_orders")) ?? []);
}

/** `/employer/jobs/<id>`. */
export async function loadEmployerJobOrder(jobOrderId: string) {
  return loader(EMPLOYER, "Could not load this job order.", async (db, user) => {
    if (!isId(jobOrderId)) stop("Job order not found.");
    const jobOrder = one(await db.from("job_orders").select(JOB_COLUMNS).eq("id", jobOrderId).eq("client_id", user.id).maybeSingle(), "Job order not found.");
    const api = db.schema("api");
    const [list, queue, placements, interviews] = await Promise.all([
      api.rpc("employer_job_orders"),
      api.rpc("employer_review_queue"),
      api.rpc("employer_placements"),
      api.rpc("employer_interviews"),
    ]);
    return {
      jobOrder,
      canEdit: jobOrder.status === "received",
      canCancel: ["received", "sourcing", "interviewing"].includes(jobOrder.status ?? ""),
      counts: (rows(list) ?? []).find((j) => j.job_order_id === jobOrderId) ?? null,
      candidates: (rows(queue) ?? []).filter((c) => c.job_order_id === jobOrderId),
      placements: (rows(placements) ?? []).filter((p) => p.job_order_id === jobOrderId),
      interviews: (rows(interviews) ?? []).filter((i) => i.job_order_id === jobOrderId),
    };
  });
}

/** FE-042: the next candidate to review, optionally for one job order. */
export async function loadNextCandidate(jobOrderId?: string | null) {
  return loader(EMPLOYER, "Could not load the next candidate.", async (db) => {
    if (jobOrderId && !isId(jobOrderId)) stop("Job order not found.");
    const next = rows(await db.schema("api").rpc("employer_next_candidate", { p_job_order_id: jobOrderId || undefined }))?.[0] ?? null;
    return { candidate: next, remaining: next?.remaining ?? 0 };
  });
}

/** FE-042: every candidate the employer has been sent. */
export async function loadCandidateQueue() {
  return loader(EMPLOYER, "Could not load candidates.", async (db) => rows(await db.schema("api").rpc("employer_review_queue")) ?? []);
}

/** FE-043. */
export async function loadEmployerInvoices() {
  return loader(EMPLOYER, "Could not load your invoices.", async (db, user) => {
    const invoices = rows(
      await db.from("invoices").select(INVOICE_COLUMNS).eq("client_id", user.id).neq("status", "draft").order("created_at", { ascending: false }).limit(PAGE_LIMIT),
    );
    const unpaid = invoices.filter((i) => i.status === "sent" || i.status === "overdue");
    return { invoices, unpaidTotal: Math.round(unpaid.reduce((sum, i) => sum + i.amount, 0) * 100) / 100 };
  });
}

export async function loadEmployerInvoice(invoiceId: string) {
  return loader(EMPLOYER, "Could not load this invoice.", async (db, user) => {
    if (!isId(invoiceId)) stop("Invoice not found.");
    return one(await db.from("invoices").select(INVOICE_COLUMNS).eq("id", invoiceId).eq("client_id", user.id).neq("status", "draft").maybeSingle(), "Invoice not found.");
  });
}

export async function loadEmployerTimesheets(status?: string | null) {
  return loader(EMPLOYER, "Could not load your timesheets.", async (db) => {
    if (status && !oneOf(TIMESHEET_STATUSES, status)) stop("Pick a status.");
    return rows(await db.schema("api").rpc("employer_timesheets", { p_status: status || undefined })) ?? [];
  });
}

/** FE-044. */
export async function loadEmployerInterviews(from?: string | null) {
  return loader(EMPLOYER, "Could not load your interviews.", async (db) => {
    const start = from ? timestamp(from) : null;
    if (from && !start) stop("Pick a valid date.");
    return rows(await db.schema("api").rpc("employer_interviews", { p_from: start ?? undefined })) ?? [];
  });
}
