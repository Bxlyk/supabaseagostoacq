import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { loadReport, loadReportOverview } from "@/lib/data/reports";
import { formatCents, formatDate, formatMoney, humanize } from "@/lib/format";
import { areaOf, drillHref, findReport, formatCell, formatMonth, readFilters, readRange, REPORT_AREAS, REPORTS, reportSearch, toDateRange, type Report, type ReportRow } from "@/lib/reports/catalog";
import { cn } from "@/lib/utils";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { CsvLink, RangePicker, ReportTable } from "@/components/space/backoffice/report-table";
import { BarChartCard } from "@/components/space/chart-04/bar-chart-card";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError, Panel } from "@/components/space/kit/page";
import { StatCards } from "@/components/space/statistics-06/stat-cards";

export const metadata: Metadata = { title: "Reports" };

function chartPoints(rows: ReportRow[], by: string, value?: string) {
  const dated = by === "month" || by.endsWith("_on");
  const totals = new Map<string, number>();
  for (const r of rows) {
    const raw = String(r[by] ?? "unknown");
    const key = dated ? raw.slice(0, 7) : raw;
    totals.set(key, (totals.get(key) ?? 0) + (value ? Number(r[value] ?? 0) : 1));
  }
  const entries = [...totals].sort((a, b) => (dated ? a[0].localeCompare(b[0]) : b[1] - a[1]));
  return (dated ? entries.slice(-12) : entries.slice(0, 8)).map(([k, v]) => ({ name: dated ? formatMonth(k) : humanize(k), value: Math.round(v * 100) / 100 }));
}

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireRole(["admin"]);
  const params = await searchParams;
  const get = (k: string) => {
    const v = params[k];
    return typeof v === "string" ? v : undefined;
  };
  const range = readRange(get("from"), get("to"));
  const single = findReport(get("report"));
  const area = single ? areaOf(single.view) : (REPORT_AREAS.find((a) => a.id === get("area")) ?? REPORT_AREAS[0]);
  const filters = single ? readFilters(single, get) : {};
  const views = single ? [single.view] : area.reports;
  const dates = toDateRange(range);
  const [overview, loaded] = await Promise.all([
    single ? Promise.resolve(null) : loadReportOverview(range.from === "all" ? { from: "2000-01-01", to: "2100-01-01" } : dates),
    Promise.all(
      views.map(async (v) => {
        const r = await loadReport(v, dates, filters);
        return r.ok
          ? { report: REPORTS[v], rows: r.data.rows as ReportRow[], dated: r.data.dated, rangePending: r.data.rangePending, monthly: r.data.monthly, error: null }
          : { report: REPORTS[v], rows: [], dated: false, rangePending: false, monthly: false, error: r.error };
      }),
    ),
  ]);
  const error = (overview && !overview.ok ? overview.error : null) ?? loaded.find((l) => l.error)?.error ?? null;
  const k = overview?.ok ? overview.data.kpis : null;
  const rangeLabel = range.from === "all" ? "All time" : `${formatDate(range.from)} – ${formatDate(range.to)}`;
  const to = (report: string, f: Record<string, string> = {}) => `/admin/reports?${reportSearch({ report, ...range, filters: f })}`;
  const base = reportSearch({ ...(single ? { report: single.view, filters } : { area: area.id }), from: "", to: "" });
  const chartSource = loaded.find((l) => l.report.view === area.chart.report);
  const points = chartSource ? chartPoints(chartSource.rows, area.chart.by, area.chart.value) : [];
  const chartTotal = points.reduce((t, p) => t + p.value, 0);
  const csv = (r: Report) => `/admin/reports/csv?${reportSearch({ report: r.view, ...range, filters })}`;

  return (
    <BackOfficePage
      title={single ? single.title : "Reports"}
      description={single ? single.description : "Every area of the business. Click a number to see the records behind it."}
      back={single ? { href: `/admin/reports?${reportSearch({ area: area.id, ...range })}`, label: `${area.title} reports` } : undefined}
    >
      <div className="flex flex-col gap-3">
        {!single && (
          <nav aria-label="Report area" className="flex flex-wrap gap-2">
            {REPORT_AREAS.map((a) => (
              <Link
                key={a.id}
                href={`/admin/reports?${reportSearch({ area: a.id, ...range })}`}
                aria-current={a.id === area.id ? "page" : undefined}
                className={cn("inline-flex min-h-11 items-center rounded-full border px-4 py-1.5 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", a.id === area.id ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground")}
              >
                {a.title}
              </Link>
            ))}
          </nav>
        )}
        <RangePicker key={`${range.from}-${range.to}-${base}`} from={range.from} to={range.to} base={base} />
        {Object.keys(filters).length > 0 && single && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            Filtered by {Object.entries(filters).map(([key, v]) => `${humanize(key.replace(/_id$/, ""))}${key.endsWith("_id") ? "" : `: ${humanize(v)}`}`).join(", ")}
            <LinkButton href={to(single.view)} variant="ghost" size="sm">
              Clear
            </LinkButton>
          </div>
        )}
      </div>
      <LoadError message={error ? "Could not load every report." : null} />
      {k && (
        <StatCards
          items={[
            { title: "New seekers", value: k.new_seekers, art: "employees", href: to("seekers_detail") },
            { title: "New employers", value: k.new_employers, art: "clients", href: to("employers_detail") },
            { title: "Hires", value: k.hires, art: "projects", href: to("placements_detail") },
            { title: "AI uses", value: k.ai_uses, art: "chart", href: to("ai_usage_detail") },
            { title: "Rewrites paid", value: k.rewrites_paid, hint: formatCents(k.rewrite_revenue_cents), art: "payroll", href: to("rewrites_detail", { status: "paid" }) },
            { title: "Unanswered chats", value: k.unanswered_threads, art: "events", href: to("chat_detail", { awaiting_reply: "true" }) },
          ]}
        />
      )}
      {!single && chartSource && !chartSource.error && (
        <BarChartCard
          title={area.chart.title}
          total={area.chart.unit === "Dollars" ? formatMoney(chartTotal) : String(chartTotal)}
          caption={chartSource.dated ? rangeLabel : "All time"}
          unit={area.chart.unit}
          data={points}
        />
      )}
      {loaded.map(({ report, rows, dated, rangePending, monthly, error: e }) => {
        if (e) return null;
        const scope = dated
          ? monthly && range.from !== "all" ? `${rangeLabel} (whole months)` : rangeLabel
          : rangePending ? "All time. Date filtering for this summary starts with the next database update" : "All time";
        const keepRange = dated && !monthly;
        if (report.summary) {
          const row = rows[0] ?? {};
          return (
            <Panel key={report.view} title={report.title} eyebrow={report.description} action={<CsvLink href={csv(report)} label={report.title} />}>
              <p className="-mt-2 text-sm text-muted-foreground">{scope}.</p>
              <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                {report.columns.map((col) => {
                  const href = drillHref(keepRange, col, row, range);
                  const text = formatCell(col, row[col.key] ?? null);
                  return (
                    <div key={col.key} className="rounded-2xl border p-3">
                      <dt className="text-xs text-muted-foreground">{col.label}</dt>
                      <dd className="mt-1 text-xl font-semibold">{href ? <Link href={href} className="text-brand hover:underline">{text}</Link> : text}</dd>
                    </div>
                  );
                })}
              </dl>
            </Panel>
          );
        }
        return (
          <ReportTable
            key={report.view}
            id={report.view}
            title={report.title}
            description={`${report.description} ${scope}.`}
            csv={csv(report)}
            columns={report.columns.map((col) => ({ key: col.key, label: col.label }))}
            rows={rows.map((row) => report.columns.map((col) => ({ text: formatCell(col, row[col.key] ?? null), href: row[col.key] == null ? null : drillHref(keepRange, col, row, range) })))}
          />
        );
      })}
    </BackOfficePage>
  );
}
