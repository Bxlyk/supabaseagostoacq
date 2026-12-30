import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyOf, nameOf } from "@/lib/backoffice/people";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadStaffTimesheets } from "@/lib/data/backoffice";
import { StaffBillingNav } from "@/components/space/backoffice/billing-nav";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { TimesheetsBoard } from "@/components/space/backoffice/timesheets-board";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Timesheets" };

export default async function StaffTimesheetsPage() {
  const user = await requireRole(["staff", "admin"]);
  const result = await loadStaffTimesheets();
  const today = new Date(`${zonedDateKey(new Date())}T12:00:00Z`);
  today.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  const data = result.ok ? result.data : null;
  const placements = new Map<string, NonNullable<NonNullable<typeof data>["placements"][number]>>();
  for (const p of data?.placements ?? []) placements.set(p.placementId, p);
  for (const t of data?.timesheets ?? []) if (t.placement) placements.set(t.placement.placementId, t.placement);

  return (
    <BackOfficePage title="Timesheets" description="Log weekly hours for hourly placements, then bill approved weeks.">
      <StaffBillingNav current="/staff/timesheets" />
      <LoadError message={result.ok ? null : result.error} />
      {data &&
        (placements.size === 0 ? (
          <EmptyState title="No hourly placements" description="Placements billed by timesheet will show up here." action={{ label: "Open pipeline", href: "/staff/pipeline" }} />
        ) : (
          <TimesheetsBoard
            isAdmin={user.role === "admin"}
            thisWeek={today.toISOString().slice(0, 10)}
            billable={data.billable.map((b) => ({ clientId: b.clientId, company: companyOf(b.employer), weeks: b.weeks, hours: b.hours, amount: b.amount, missingRate: b.missingRate }))}
            placements={[...placements.values()].map((p) => ({
              id: p.placementId,
              name: nameOf(p.candidate),
              code: p.candidate?.candidateCode ?? "",
              clientId: p.clientId,
              company: companyOf(p.employer),
              title: p.jobTitle ?? "—",
              billRate: p.billRate,
              payRate: p.payRate,
              payPeriod: p.payPeriod,
              active: p.status === "started",
            }))}
            sheets={data.timesheets.map((t) => ({
              id: t.id,
              placementId: t.placement_id,
              weekStart: t.week_start,
              hours: t.hours,
              notes: t.notes,
              clientNote: t.client_note,
              status: t.status,
              billed: Boolean(t.invoice_id),
            }))}
          />
        ))}
    </BackOfficePage>
  );
}
