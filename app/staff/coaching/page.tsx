import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadStaff, nameOf } from "@/lib/backoffice/people";
import { loadStaffCoaching } from "@/lib/data/admin";
import { CoachingPackages, CoachingTable } from "@/components/space/backoffice/coaching-table";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Coaching" };

export default async function StaffCoachingPage() {
  const user = await requireRole(["staff", "admin"]);
  const [result, staff] = await Promise.all([loadStaffCoaching(), loadStaff()]);
  const rows = result.ok ? result.data.sessions : [];
  return (
    <BackOfficePage title="Coaching" description="Sessions seekers have requested.">
      <LoadError message={result.ok ? staff.error?.message : result.error} />
      {result.ok &&
        (rows.length === 0 ? (
          <EmptyState title="No coaching requests" description="Requests from the plans page will show up here." action={{ label: "View seekers", href: "/staff/pipeline" }} />
        ) : (
          <CoachingTable
            me={user.id}
            staff={staff.staff}
            sessions={rows.map((r) => ({
              id: r.id,
              name: nameOf(r.seeker),
              code: r.seeker?.candidateCode ?? "",
              title: r.packageTitle ?? "Coaching",
              status: r.status,
              coachId: r.coach_id,
              coach: r.coach_id ? nameOf(r.coach) : null,
              scheduledAt: r.scheduled_at,
              createdAt: r.created_at,
              note: r.seeker_note,
            }))}
          />
        ))}
      {result.ok && (
        <CoachingPackages
          isAdmin={user.role === "admin"}
          packages={result.data.packages.map((p) => ({ id: p.id, slug: p.slug, title: p.title, description: p.description, priceCents: p.price_cents, sessionCount: p.session_count, published: p.is_published }))}
        />
      )}
    </BackOfficePage>
  );
}
