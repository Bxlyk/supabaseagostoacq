import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadEmployerTimesheets } from "@/lib/data/employer";
import { BillingNav } from "@/components/space/employer-billing/billing-nav";
import { TimesheetList } from "@/components/space/employer-billing/timesheet-list";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError, PageHeading } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Timesheets" };

export default async function EmployerTimesheetsPage() {
  await requireRole(["client"]);
  const result = await loadEmployerTimesheets();
  const rows = [...(result.ok ? result.data : [])].sort((a, b) => b.week_start.localeCompare(a.week_start));
  return (
    <div className="flex flex-col gap-3 lg:gap-6">
      <PageHeading title="Timesheets" description="Approve weekly hours for your temp and contract placements." className="max-lg:gap-2" />
      <BillingNav current="/employer/timesheets" />
      <LoadError message={result.ok ? null : result.error} />
      {result.ok &&
        (rows.length === 0 ? (
          <EmptyState title="No timesheets yet" description="Weekly hours for temp placements will show up here for approval." action={{ label: "View invoices", href: "/employer/invoices" }} />
        ) : (
          <TimesheetList timesheets={rows} />
        ))}
    </div>
  );
}
