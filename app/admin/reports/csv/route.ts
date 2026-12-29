import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { findReport, readFilters, toCsv } from "@/lib/reports/catalog";
import { loadReport, readRange } from "@/lib/reports/load";

/** Admin CSV export of one reporting view. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const params = request.nextUrl.searchParams;
  const report = findReport(params.get("report"));
  if (!report) return NextResponse.json({ error: "Unknown report." }, { status: 404 });
  const range = readRange(params.get("from"), params.get("to"));
  const { rows, error } = await loadReport(report, { ...range, filters: readFilters(report, (k) => params.get(k)) });
  if (error) return NextResponse.json({ error: "Could not export this report." }, { status: 500 });
  const suffix = report.date && range.from !== "all" ? `${range.from}_${range.to}` : "all";
  return new Response(toCsv(report, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${report.view}_${suffix}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
