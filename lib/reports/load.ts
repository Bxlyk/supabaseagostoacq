import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { zonedDateKey } from "@/lib/backoffice/time";
import { isDay, type Report, type ReportQuery, type ReportRow } from "@/lib/reports/catalog";
import { createClient } from "@/lib/supabase/server";

const PAGE = 1000;
const MAX = 10000;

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

export async function loadReport(report: Report, query: ReportQuery): Promise<{ rows: ReportRow[]; error: { message: string; code?: string } | null }> {
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const rows: ReportRow[] = [];
  for (let offset = 0; offset < MAX; offset += PAGE) {
    let q = supabase.schema("reporting").from(report.view).select("*");
    const d = report.date;
    if (d && query.from !== "all") {
      const start = d.kind === "month" ? `${query.from.slice(0, 7)}-01` : query.from;
      q = d.kind === "time" ? q.gte(d.key, start).lt(d.key, shift(query.to, 1)) : q.gte(d.key, start).lte(d.key, query.to);
    }
    for (const [k, v] of Object.entries(query.filters)) q = q.eq(k, v);
    if (d) q = q.order(d.key, { ascending: false });
    const first = report.columns[0].key;
    if (!report.summary && first !== d?.key) q = q.order(first, { ascending: true });
    const { data, error } = await q.range(offset, offset + PAGE - 1);
    if (error) return { rows, error };
    rows.push(...((data ?? []) as ReportRow[]));
    if (!data || data.length < PAGE) break;
  }
  return { rows, error: null };
}
