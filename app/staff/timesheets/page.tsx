import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyName, loadPeople, personName } from "@/lib/backoffice/people";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { StaffBillingNav } from "@/components/space/backoffice/billing-nav";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { TimesheetsBoard } from "@/components/space/backoffice/timesheets-board";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Timesheets" };

export default async function StaffTimesheetsPage() {
  await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const [placements, sheets] = await Promise.all([
    supabase.from("placements").select("id, seeker_id, client_id, bill_rate, status, job_orders(title)").eq("billing_type", "timesheet").order("hire_date", { ascending: false }),
    supabase.from("timesheets").select("id, placement_id, week_start, hours, notes, client_note, status, invoice_id").order("week_start", { ascending: false }).limit(400),
  ]);
  const list = placements.data ?? [];
  const { people, error: peopleError } = await loadPeople(list.flatMap((p) => [p.seeker_id, p.client_id]));
  const today = new Date(`${zonedDateKey(new Date())}T12:00:00Z`);
  today.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  const error = placements.error ?? sheets.error;

  return (
    <BackOfficePage title="Timesheets" description="Log weekly hours for hourly placements, then bill approved weeks.">
      <StaffBillingNav current="/staff/timesheets" />
      <LoadError message={loadError(error ?? peopleError, "Could not load timesheets.")} />
      {!error &&
        (list.length === 0 ? (
          <EmptyState title="No hourly placements" description="Placements billed by timesheet will show up here." />
        ) : (
          <TimesheetsBoard
            thisWeek={today.toISOString().slice(0, 10)}
            placements={list.map((p) => ({
              id: p.id,
              name: personName(people, p.seeker_id),
              code: people.get(p.seeker_id)?.code ?? "",
              clientId: p.client_id,
              company: companyName(people, p.client_id),
              title: p.job_orders?.title ?? "—",
              billRate: p.bill_rate,
              active: p.status === "started",
            }))}
            sheets={(sheets.data ?? []).map((t) => ({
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
