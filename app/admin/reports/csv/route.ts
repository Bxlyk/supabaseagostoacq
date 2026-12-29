import { NextResponse, type NextRequest } from "next/server";
import { exportReportCsv } from "@/lib/actions/exports";
import { getCurrentUser } from "@/lib/auth/session";
import { findReport, readFilters, readRange, toDateRange } from "@/lib/reports/catalog";

/** Admin CSV export of one reporting view. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const params = request.nextUrl.searchParams;
  const report = findReport(params.get("report"));
  if (!report) return NextResponse.json({ error: "Unknown report." }, { status: 404 });
  const range = readRange(params.get("from"), params.get("to"));
  const result = await exportReportCsv(report.view, toDateRange(range), { filters: readFilters(report, (k) => params.get(k)), labeled: true });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 500 });
  return new Response(result.data.content, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${result.data.fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
