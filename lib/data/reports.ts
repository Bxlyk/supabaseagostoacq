import "server-only";
import { isMissingSchema } from "@/lib/actions/result";
import { isDate } from "@/lib/actions/validate";
import { zonedDateKey, zonedMidnight } from "@/lib/backoffice/time";
import { allRows, loader, rows, stop, type Db } from "@/lib/data/shared";
import { findReport } from "@/lib/reports/catalog";
import type { Database } from "@/lib/supabase/database.types";

type Views = Database["reporting"]["Views"];
export type ReportName = keyof Views;
export type ReportRow<N extends ReportName = ReportName> = Views[N]["Row"];

type Between = Exclude<keyof Database["reporting"]["Functions"], "kpis">;
type Spec = { label: string; date?: string; between?: Between; month?: boolean; instant?: boolean; order: string };

/** Every admin report, the column its date filter uses, and a stable sort column. */
export const REPORTS: Record<ReportName, Spec> = {
  revenue_summary: { label: "Revenue", between: "revenue_summary_between", order: "invoices_paid" },
  placements_detail: { label: "Placements", date: "hire_date", order: "placement_id" },
  hires_by_month: { label: "Hires by month", date: "hire_month", month: true, order: "job_type" },
  hiring_funnel: { label: "Hiring funnel", between: "hiring_funnel_between", order: "job_order_id" },
  hiring_funnel_by_month: { label: "Hiring funnel by month", date: "month", month: true, order: "month" },
  hiring_submitted_detail: { label: "Submitted candidates", date: "submitted_on", order: "review_id" },
  hiring_interviewed_detail: { label: "Interviews", date: "interviewed_on", order: "interview_id" },
  time_to_fill_by_client: { label: "Time to fill", between: "time_to_fill_by_client_between", order: "client_id" },
  job_orders_summary: { label: "Job orders", date: "opened_on", order: "job_order_id" },
  invoices_detail: { label: "Invoices", date: "created_on", order: "invoice_id" },
  timesheets_detail: { label: "Timesheets", date: "week_start", order: "timesheet_id" },
  employers_summary: { label: "Employers summary", between: "employers_summary_between", order: "employers" },
  employers_detail: { label: "Employers", date: "signed_up_on", order: "client_id" },
  seekers_by_stage: { label: "Seekers by stage", between: "seekers_by_stage_between", order: "search_stage" },
  seekers_detail: { label: "Seekers", date: "signed_up_on", order: "seeker_id" },
  resume_score_changes: { label: "Resume score changes", between: "resume_score_changes_between", order: "seeker_id" },
  subscriptions_detail: { label: "Subscriptions", date: "started_on", order: "seeker_id" },
  rewrites_detail: { label: "Rewrites", date: "created_on", order: "purchase_id" },
  coaching_detail: { label: "Coaching", date: "requested_on", order: "session_id" },
  ai_usage_by_month: { label: "AI usage by month", date: "period_start", month: true, order: "tool" },
  ai_usage_detail: { label: "AI usage", date: "created_at", instant: true, order: "event_id" },
  ai_limit_hits: { label: "AI limit hits", date: "period_start", month: true, order: "seeker_id" },
  chat_summary: { label: "Chat summary", between: "chat_summary_between", order: "unanswered" },
  chat_detail: { label: "Chat", date: "started_on", order: "thread_id" },
};

export const MAX_REPORT_ROWS = 20_000;

export type DateRange = { from?: string | null; to?: string | null };
export type ReportFilters = Record<string, string>;

export function isReportName(value: unknown): value is ReportName {
  return typeof value === "string" && Object.hasOwn(REPORTS, value);
}

function parseRange(range: DateRange | undefined) {
  const from = range?.from || null;
  const to = range?.to || null;
  if ((from && !isDate(from)) || (to && !isDate(to))) stop("Pick valid dates.");
  if (from && to && from > to) stop("The start date must be before the end date.");
  return { from, to };
}

function midnight(day: string, plusDays = 0): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + plusDays);
  return zonedMidnight(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()).toISOString();
}

type LooseQuery = {
  eq(c: string, v: string): LooseQuery;
  gte(c: string, v: string): LooseQuery;
  lte(c: string, v: string): LooseQuery;
  lt(c: string, v: string): LooseQuery;
  order(c: string, o?: { ascending?: boolean }): LooseQuery;
  range(a: number, b: number): PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string; code?: string } | null }>;
};

export async function readReport(db: Db, name: ReportName, range: DateRange | undefined, filters: ReportFilters = {}) {
  const spec = REPORTS[name];
  const { from, to } = parseRange(range);
  const allowed = findReport(name)?.filters ?? [];
  const where = Object.entries(filters ?? {});
  for (const [key, value] of where) if (!allowed.includes(key) || typeof value !== "string" || value.length > 100) stop("That filter is not valid.");
  let rangePending = false;
  if (spec.between && (from || to)) {
    const result = await db.schema("reporting").rpc(spec.between, { p_from: from ?? "1900-01-01", p_to: to ?? "9999-12-31" });
    if (isMissingSchema(result.error)) rangePending = true;
    else {
      const list = ((rows(result) ?? []) as Record<string, unknown>[])
        .filter((r) => where.every(([key, value]) => String(r[key]) === value))
        .sort((x, y) => String(x[spec.order] ?? "").localeCompare(String(y[spec.order] ?? ""), undefined, { numeric: true }));
      return { name, label: spec.label, dateColumn: null, dated: true, rangePending, monthly: false, from, to, rows: list, truncated: false };
    }
  }
  const records = await allRows((a, b) => {
    let q = db.schema("reporting").from(name).select("*") as unknown as LooseQuery;
    if (spec.date) {
      if (from) q = q.gte(spec.date, spec.instant ? midnight(from) : spec.month ? `${from.slice(0, 7)}-01` : from);
      if (to) q = spec.instant ? q.lt(spec.date, midnight(to, 1)) : q.lte(spec.date, to);
      q = q.order(spec.date, { ascending: false });
    }
    for (const [key, value] of where) q = q.eq(key, value);
    if (spec.order !== spec.date) q = q.order(spec.order);
    return q.range(a, b);
  }, MAX_REPORT_ROWS);
  return {
    name,
    label: spec.label,
    dateColumn: spec.date ?? null,
    dated: Boolean(spec.date),
    rangePending,
    monthly: Boolean(spec.month),
    from: spec.date ? from : null,
    to: spec.date ? to : null,
    rows: records,
    truncated: records.length >= MAX_REPORT_ROWS,
  };
}

export async function listReports() {
  return loader(["admin"], "Could not list reports.", async () =>
    (Object.keys(REPORTS) as ReportName[]).map((name) => ({ name, label: REPORTS[name].label, dateColumn: REPORTS[name].date ?? null, dated: Boolean(REPORTS[name].date ?? REPORTS[name].between) })),
  );
}

/** One admin report. Summary reports use their date-range function when a range is given. */
export async function loadReport(name: string, range: DateRange = {}, filters: ReportFilters = {}) {
  return loader(["admin"], "Could not load the report.", async (db) => {
    if (!isReportName(name)) stop("Pick a report.");
    return readReport(db, name, range, filters);
  });
}

/** Headline numbers for the reports page. Defaults to the last 30 days. */
export async function loadReportOverview(range: DateRange = {}) {
  return loader(["admin"], "Could not load the reports overview.", async (db) => {
    const parsed = parseRange(range);
    const to = parsed.to ?? zonedDateKey(new Date());
    const from = parsed.from ?? new Date(Date.parse(`${to}T00:00:00Z`) - 29 * 86_400_000).toISOString().slice(0, 10);
    if (from > to) stop("The start date must be before the end date.");
    const reporting = db.schema("reporting");
    const span = { from, to };
    const [kpis, revenue, employers, chat, stages, funnel] = await Promise.all([
      reporting.rpc("kpis", { p_from: from, p_to: to }),
      readReport(db, "revenue_summary", span),
      readReport(db, "employers_summary", span),
      readReport(db, "chat_summary", span),
      readReport(db, "seekers_by_stage", span),
      reporting.from("hiring_funnel_by_month").select("*").order("month", { ascending: false }).limit(12),
    ]);
    return {
      from,
      to,
      kpis: rows(kpis)?.[0] ?? null,
      revenue: (revenue.rows[0] as ReportRow<"revenue_summary"> | undefined) ?? null,
      employers: (employers.rows[0] as ReportRow<"employers_summary"> | undefined) ?? null,
      chat: (chat.rows[0] as ReportRow<"chat_summary"> | undefined) ?? null,
      seekersByStage: stages.rows as ReportRow<"seekers_by_stage">[],
      hiringFunnelByMonth: rows(funnel),
    };
  });
}
