import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadPeople, loadStaff, personName } from "@/lib/backoffice/people";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { CoachingTable } from "@/components/space/backoffice/coaching-table";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Coaching" };

export default async function StaffCoachingPage() {
  const user = await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const [sessions, staff] = await Promise.all([
    supabase.from("coaching_sessions").select("id, seeker_id, coach_id, status, scheduled_at, created_at, seeker_note, coaching_packages(title)").order("created_at", { ascending: false }).limit(200),
    loadStaff(),
  ]);
  const rows = sessions.data ?? [];
  const { people, error: peopleError } = await loadPeople(rows.flatMap((r) => [r.seeker_id, r.coach_id]));
  return (
    <BackOfficePage title="Coaching" description="Sessions seekers have requested.">
      <LoadError message={loadError(sessions.error ?? staff.error ?? peopleError, "Could not load coaching.")} />
      {!sessions.error &&
        (rows.length === 0 ? (
          <EmptyState title="No coaching requests" description="Requests from the plans page will show up here." />
        ) : (
          <CoachingTable
            me={user.id}
            staff={staff.staff}
            sessions={rows.map((r) => ({
              id: r.id,
              name: personName(people, r.seeker_id),
              code: people.get(r.seeker_id)?.code ?? "",
              title: r.coaching_packages?.title ?? "Coaching",
              status: r.status,
              coachId: r.coach_id,
              coach: r.coach_id ? personName(people, r.coach_id) : null,
              scheduledAt: r.scheduled_at,
              createdAt: r.created_at,
              note: r.seeker_note,
            }))}
          />
        ))}
    </BackOfficePage>
  );
}
