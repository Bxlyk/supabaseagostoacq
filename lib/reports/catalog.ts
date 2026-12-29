import { zonedDateKey } from "@/lib/backoffice/time";
import { formatCents, formatDate, formatDateTime, formatMoney, humanize } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";

export type ReportView = keyof Database["reporting"]["Views"];
export type ReportRow = Record<string, string | number | boolean | null>;
type Kind = "text" | "number" | "money" | "cents" | "date" | "datetime" | "month" | "label" | "pct" | "bool";

export type ReportColumn = {
  key: string;
  label: string;
  kind?: Kind;
  /** Click-through to a detail report, filtered by columns of this row. */
  drill?: { report: ReportView; match: Record<string, string> };
  href?: (row: ReportRow) => string | null;
};

export type Report = {
  view: ReportView;
  title: string;
  description: string;
  columns: ReportColumn[];
  /** Columns that may be used as drill-down filters. */
  filters?: string[];
  summary?: boolean;
};

export type ReportArea = { id: string; title: string; reports: ReportView[]; chart: { report: ReportView; by: string; value?: string; title: string; unit: string } };

const c = (key: string, label: string, kind: Kind = "text", extra: Partial<ReportColumn> = {}): ReportColumn => ({ key, label, kind, ...extra });
const drill = (report: ReportView, match: Record<string, string> = {}) => ({ drill: { report, match } });
const link = (prefix: string, key: string) => ({ href: (r: ReportRow) => (r[key] ? `${prefix}${r[key]}` : null) });

const LIST: Report[] = [
  {
    view: "hires_by_month", title: "Hires by month", description: "Hires, fall-offs, conversions and fees.",
    columns: [
      c("hire_month", "Month", "month"), c("job_type", "Job type", "label"),
      c("hires", "Hires", "number", drill("placements_detail", { hire_month: "hire_month", job_type: "job_type" })),
      c("fall_offs", "Fall-offs", "number", drill("placements_detail", { hire_month: "hire_month", job_type: "job_type" })),
      c("conversions", "Conversions", "number", drill("placements_detail", { hire_month: "hire_month", job_type: "job_type" })),
      c("placement_fees", "Placement fees", "money"), c("avg_days_to_fill", "Avg days to fill", "number"),
    ],
  },
  {
    view: "hiring_funnel_by_month", title: "Funnel by month", description: "Submitted, interviewed and hired each month.",
    columns: [
      c("month", "Month", "month"),
      c("submitted", "Submitted", "number", drill("hiring_submitted_detail", { submitted_month: "month" })),
      c("interviewed", "Interviewed", "number", drill("hiring_interviewed_detail", { interviewed_month: "month" })),
      c("hired", "Hired", "number", drill("placements_detail", { hire_month: "month" })),
      c("submitted_to_interviewed_pct", "To interview", "pct"), c("interviewed_to_hired_pct", "To hire", "pct"),
    ],
  },
  {
    view: "hiring_funnel", title: "Funnel by job order", description: "Submissions, interviews and hires for each job order.",
    columns: [
      c("title", "Job order", "text", link("/staff/job-orders/", "job_order_id")), c("client_company", "Client"),
      c("submitted", "Submitted", "number", drill("hiring_submitted_detail", { job_order_id: "job_order_id" })),
      c("employer_yes", "Yes", "number"), c("employer_no", "No", "number"),
      c("interviews", "Interviews", "number", drill("hiring_interviewed_detail", { job_order_id: "job_order_id" })),
      c("hired", "Hired", "number", drill("placements_detail", { job_order_id: "job_order_id" })),
    ],
  },
  {
    view: "time_to_fill_by_client", title: "Time to fill by client", description: "Days from job order to hire.",
    columns: [
      c("client_company", "Client"), c("hires", "Hires", "number", drill("placements_detail", { client_id: "client_id" })),
      c("avg_days_to_fill", "Average days", "number"), c("min_days_to_fill", "Fastest", "number"), c("max_days_to_fill", "Slowest", "number"),
    ],
  },
  {
    view: "placements_detail", title: "Placements", description: "Every recorded hire.",
    filters: ["hire_month", "job_type", "job_order_id", "client_id", "status"],
    columns: [
      c("hire_date", "Hired", "date"), c("candidate_name", "Candidate", "text", link("/staff/placements/", "placement_id")), c("candidate_code", "Code"), c("client_company", "Client"),
      c("job_title", "Job order", "text", link("/staff/job-orders/", "job_order_id")), c("job_type", "Job type", "label"),
      c("status", "Status", "label"), c("billing_type", "Billing", "label"), c("fee_amount", "Fee", "money"), c("bill_rate", "Bill rate", "money"),
      c("pay_rate", "Pay", "money"), c("days_to_fill", "Days to fill", "number"),
    ],
  },
  {
    view: "hiring_submitted_detail", title: "Submitted candidates", description: "Candidates sent to employers.",
    filters: ["submitted_month", "job_order_id", "client_id"],
    columns: [
      c("submitted_on", "Submitted", "date"), c("candidate_name", "Candidate", "text", link("/staff/reviews/", "review_id")), c("candidate_code", "Code"),
      c("client_company", "Client"), c("job_title", "Job order"), c("decision", "Decision", "label"),
    ],
  },
  {
    view: "hiring_interviewed_detail", title: "Interviews", description: "Interviews that were not cancelled.",
    filters: ["interviewed_month", "job_order_id", "client_id"],
    columns: [
      c("interviewed_on", "Date", "date"), c("candidate_name", "Candidate", "text", link("/staff/pipeline/", "application_id")), c("candidate_code", "Code"),
      c("client_company", "Client"), c("job_title", "Job order"), c("status", "Status", "label"),
    ],
  },
  {
    view: "job_orders_summary", title: "Job orders", description: "Open, filled and closed roles.",
    filters: ["client_id", "bucket"],
    columns: [
      c("title", "Job order", "text", link("/staff/job-orders/", "job_order_id")), c("client_company", "Client"), c("job_type", "Job type", "label"),
      c("bucket", "Group", "label"), c("status", "Status", "label"), c("opened_on", "Opened", "date"), c("days_open", "Days open", "number"),
      c("openings_filled", "Filled", "number"), c("openings", "Requested", "number"),
    ],
  },
  {
    view: "employers_summary", title: "Employer summary", description: "Employers by sign-up date.", summary: true,
    columns: [
      c("employers", "Employers", "number", drill("employers_detail")), c("active_employers", "With job orders", "number", drill("employers_detail")),
      c("employers_without_job_orders", "No job orders yet", "number", drill("employers_detail", { job_orders: "=0" })),
      c("employer_yes", "Yes", "number"), c("employer_no", "No", "number"), c("yes_rate_pct", "Yes rate", "pct"),
    ],
  },
  {
    view: "employers_detail", title: "Employers", description: "Employers by sign-up date.",
    filters: ["job_orders"],
    columns: [
      c("company_name", "Company", "text", link("/staff/people/", "client_id")), c("signed_up_on", "Signed up", "date"),
      c("job_orders", "Job orders", "number", drill("job_orders_summary", { client_id: "client_id" })), c("open_job_orders", "Open", "number"),
      c("candidates_reviewed", "Reviewed", "number", drill("hiring_submitted_detail", { client_id: "client_id" })), c("employer_yes", "Yes", "number"), c("employer_no", "No", "number"),
    ],
  },
  {
    view: "seekers_by_stage", title: "Seekers by stage", description: "Seekers by search plan stage, using their sign-up date.",
    columns: [c("search_stage", "Stage", "label"), c("seekers", "Seekers", "number", drill("seekers_detail", { search_stage: "search_stage" }))],
  },
  {
    view: "seekers_detail", title: "Job seekers", description: "Seekers by sign-up date.",
    filters: ["search_stage", "billing_plan"],
    columns: [
      c("full_name", "Name", "text", link("/staff/people/", "seeker_id")), c("candidate_code", "Code"), c("signed_up_on", "Signed up", "date"), c("search_stage", "Stage", "label"), c("billing_plan", "Plan", "label"),
      c("applications", "Applications", "number"), c("interviewing", "Interviewing", "number"), c("interviews", "Interviews", "number"),
      c("hired_internal", "Hired (Agosto)", "number"), c("hired_outside", "Hired (outside)", "number"),
    ],
  },
  {
    view: "ai_usage_by_month", title: "AI uses by month", description: "Uses per tool.",
    columns: [c("period_start", "Month", "month"), c("tool", "Tool", "label"), c("uses", "Uses", "number", drill("ai_usage_detail", { period_start: "period_start", tool: "tool" }))],
  },
  {
    view: "ai_limit_hits", title: "Free-limit hits", description: "Free-plan seekers at a limit this month.",
    columns: [c("candidate_code", "Code"), c("tool", "Tool", "label"), c("used_count", "Used", "number"), c("monthly_limit", "Limit", "number")],
  },
  {
    view: "resume_score_changes", title: "Resume score change", description: "First and latest resume score per seeker.",
    columns: [c("candidate_code", "Code"), c("first_score", "First", "number"), c("latest_score", "Latest", "number"), c("score_change", "Change", "number"), c("scores", "Scores", "number")],
  },
  {
    view: "ai_usage_detail", title: "AI usage events", description: "Each AI tool use.",
    filters: ["period_start", "tool"],
    columns: [c("created_at", "When", "datetime"), c("candidate_code", "Code"), c("tool", "Tool", "label")],
  },
  {
    view: "revenue_summary", title: "Revenue summary", description: "Revenue by the date of each record. Subscription MRR arrives with payments.", summary: true,
    columns: [
      c("placement_fees", "Placement fees", "money", drill("placements_detail")),
      c("timesheet_billing", "Timesheet billing", "money", drill("invoices_detail", { invoice_type: "=timesheet" })),
      c("invoices_outstanding", "Outstanding", "money", drill("invoices_detail")),
      c("invoices_overdue", "Overdue", "money", drill("invoices_detail", { status: "=overdue" })),
      c("invoices_paid", "Paid", "money", drill("invoices_detail", { status: "=paid" })),
      c("rewrites_paid", "Rewrites paid", "number", drill("rewrites_detail", { status: "=paid" })),
      c("rewrite_revenue_cents", "Rewrite revenue", "cents", drill("rewrites_detail", { status: "=paid" })),
      c("rewrites_refunded", "Refunded", "number", drill("rewrites_detail", { status: "=refunded" })),
      c("premium_active", "Premium active", "number", drill("subscriptions_detail", { plan: "=premium" })),
      c("subscriptions_canceled", "Cancelled", "number", drill("subscriptions_detail", { status: "=canceled" })),
      c("coaching_requests", "Coaching requests", "number", drill("coaching_detail")),
    ],
  },
  {
    view: "invoices_detail", title: "Invoices", description: "Invoices by creation date.", filters: ["status", "client_id", "invoice_type"],
    columns: [c("invoice_number", "Invoice", "text", link("/staff/invoices/", "invoice_id")), c("client_company", "Client"), c("invoice_type", "Type", "label"), c("amount", "Amount", "money"), c("status", "Status", "label"), c("created_on", "Created", "date"), c("due_date", "Due", "date"), c("paid_at", "Paid", "date")],
  },
  {
    view: "timesheets_detail", title: "Timesheets", description: "Weekly hours and billable amounts.", filters: ["status", "client_id"],
    columns: [
      c("week_start", "Week of", "date"), c("candidate_name", "Candidate", "text", link("/staff/placements/", "placement_id")), c("candidate_code", "Code"),
      c("client_company", "Client"), c("job_title", "Job order"), c("hours", "Hours", "number"), c("bill_rate", "Bill rate", "money"),
      c("billable_amount", "Billable", "money"), c("status", "Status", "label"),
    ],
  },
  {
    view: "rewrites_detail", title: "Rewrite purchases", description: "Purchase records only.", filters: ["status"],
    columns: [c("created_on", "Date", "date"), c("candidate_code", "Code"), c("status", "Status", "label"), c("amount_cents", "Amount", "cents"), c("unlocked_at", "Unlocked", "datetime")],
  },
  {
    view: "subscriptions_detail", title: "Subscriptions", description: "Plans by start date.", filters: ["plan", "status"],
    columns: [c("candidate_code", "Code"), c("plan", "Plan", "label"), c("status", "Status", "label"), c("started_on", "Started", "date"), c("canceled_on", "Cancelled", "date"), c("current_period_end", "Period ends", "date")],
  },
  {
    view: "coaching_detail", title: "Coaching", description: "Coaching requests.", filters: ["status"],
    columns: [c("requested_on", "Requested", "date"), c("candidate_code", "Code"), c("package_slug", "Package", "label"), c("price_cents", "Price", "cents"), c("status", "Status", "label"), c("scheduled_at", "Scheduled", "datetime")],
  },
  {
    view: "chat_summary", title: "Chat summary", description: "Conversations by start date.", summary: true,
    columns: [
      c("seeker_conversations", "Seeker conversations", "number", drill("chat_detail", { kind: "=seeker_bria" })),
      c("employer_conversations", "Employer conversations", "number", drill("chat_detail", { kind: "=client_bria" })),
      c("unanswered", "Unanswered", "number", drill("chat_detail", { awaiting_reply: "=true" })),
      c("avg_first_reply_minutes", "Avg minutes to first reply", "number"),
    ],
  },
  {
    view: "chat_detail", title: "Conversations", description: "Conversations by start date.", filters: ["kind", "awaiting_reply"],
    columns: [c("started_on", "Started", "date", link("/staff/messages/", "thread_id")), c("kind", "From", "label"), c("awaiting_reply", "Waiting", "bool"), c("first_reply_minutes", "Minutes to first reply", "number")],
  },
];

export const REPORTS = Object.fromEntries(LIST.map((r) => [r.view, r])) as Record<ReportView, Report>;

export const REPORT_AREAS: ReportArea[] = [
  { id: "hiring", title: "Hiring", reports: ["hires_by_month", "hiring_funnel_by_month", "hiring_funnel", "time_to_fill_by_client", "placements_detail", "hiring_submitted_detail", "hiring_interviewed_detail"], chart: { report: "hiring_funnel_by_month", by: "month", value: "hired", title: "Hires by month", unit: "Hires" } },
  { id: "job-orders", title: "Job orders", reports: ["job_orders_summary"], chart: { report: "job_orders_summary", by: "bucket", title: "Job orders by group", unit: "Job orders" } },
  { id: "employers", title: "Employers", reports: ["employers_summary", "employers_detail"], chart: { report: "employers_detail", by: "signed_up_on", title: "Employer sign-ups", unit: "Employers" } },
  { id: "seekers", title: "Seekers", reports: ["seekers_by_stage", "seekers_detail"], chart: { report: "seekers_by_stage", by: "search_stage", value: "seekers", title: "Seekers by stage", unit: "Seekers" } },
  { id: "ai", title: "AI tools", reports: ["ai_usage_by_month", "ai_limit_hits", "resume_score_changes", "ai_usage_detail"], chart: { report: "ai_usage_by_month", by: "tool", value: "uses", title: "AI uses by tool", unit: "Uses" } },
  { id: "revenue", title: "Revenue", reports: ["revenue_summary", "invoices_detail", "timesheets_detail", "rewrites_detail", "subscriptions_detail", "coaching_detail"], chart: { report: "invoices_detail", by: "status", value: "amount", title: "Invoices by status", unit: "Dollars" } },
  { id: "chat", title: "Chat", reports: ["chat_summary", "chat_detail"], chart: { report: "chat_detail", by: "started_on", title: "Conversations started", unit: "Conversations" } },
];

export function findReport(view: string | null | undefined): Report | null {
  return view && Object.hasOwn(REPORTS, view) ? REPORTS[view as ReportView] : null;
}

export function areaOf(view: ReportView): ReportArea {
  return REPORT_AREAS.find((a) => a.reports.includes(view)) ?? REPORT_AREAS[0];
}

const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
export const formatMonth = (v: string) => monthFmt.format(new Date(`${v.slice(0, 7)}-15T00:00:00Z`));

export function formatCell(col: ReportColumn, value: ReportRow[string]): string {
  if (value == null || value === "") return "—";
  switch (col.kind) {
    case "money": return formatMoney(Number(value));
    case "cents": return formatCents(Number(value));
    case "date": return formatDate(String(value));
    case "datetime": return formatDateTime(String(value));
    case "month": return formatMonth(String(value));
    case "label": return value === "seeker_bria" ? "Seeker" : value === "client_bria" ? "Employer" : humanize(String(value));
    case "pct": return `${value}%`;
    case "bool": return value ? "Yes" : "No";
    default: return String(value);
  }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (v: string | null | undefined): v is string => Boolean(v && DAY.test(v) && !Number.isNaN(Date.parse(v)));

function shift(day: string, days: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Reads `from`/`to`; defaults to the last 12 months. `all` means no limit. */
export function readRange(from: string | null | undefined, to: string | null | undefined) {
  if (from === "all" || to === "all") return { from: "all", to: "all" };
  const today = zonedDateKey(new Date());
  const end = isDay(to) ? to : today;
  const start = isDay(from) ? from : shift(end, -364);
  return start <= end ? { from: start, to: end } : { from: end, to: start };
}

export const toDateRange = (range: { from: string; to: string }) => (range.from === "all" ? {} : range);

export function readFilters(report: Report, get: (key: string) => string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of report.filters ?? []) {
    const v = get(`f_${key}`);
    if (v) out[key] = v.slice(0, 100);
  }
  return out;
}

export function reportSearch(params: { area?: string; report?: string; from: string; to: string; filters?: Record<string, string> }) {
  const s = new URLSearchParams();
  if (params.area) s.set("area", params.area);
  if (params.report) s.set("report", params.report);
  s.set("from", params.from);
  s.set("to", params.to);
  for (const [k, v] of Object.entries(params.filters ?? {})) s.set(`f_${k}`, v);
  return s.toString();
}

/** Drill-downs from all-time summaries open the full history. */
export function drillHref(keepRange: boolean, col: ReportColumn, row: ReportRow, range: { from: string; to: string }): string | null {
  if (!col.drill) return col.href?.(row) ?? null;
  const filters: Record<string, string> = {};
  for (const [target, from] of Object.entries(col.drill.match)) {
    const v = from.startsWith("=") ? from.slice(1) : row[from];
    if (v != null) filters[target] = String(v);
  }
  const r = keepRange ? range : { from: "all", to: "all" };
  return `/admin/reports?${reportSearch({ report: col.drill.report, ...r, filters })}`;
}
