import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { BillingNav } from "@/components/space/employer-billing/billing-nav";
import { TimesheetList } from "@/components/space/employer-billing/timesheet-list";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError, PageHeading } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Timesheets" };

export default async function EmployerTimesheetsPage() {
  await requireRole(["client"]);
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("employer_timesheets");
  const rows = [...(data ?? [])].sort((a, b) => b.week_start.localeCompare(a.week_start));
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Timesheets" description="Approve weekly hours for your temp and contract placements." />
      <BillingNav current="/employer/timesheets" />
      <LoadError message={loadError(error, "Could not load your timesheets.")} />
      {!error &&
        (rows.length === 0 ? (
          <EmptyState title="No timesheets yet" description="Weekly hours for temp placements will show up here for approval." action={{ label: "View invoices", href: "/employer/invoices" }} />
        ) : (
          <TimesheetList timesheets={rows} />
        ))}
    </div>
  );
}
