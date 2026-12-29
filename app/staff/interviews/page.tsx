import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyName, loadPeople, personName } from "@/lib/backoffice/people";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { InterviewsBoard } from "@/components/space/backoffice/interviews-board";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Interviews" };

export default async function StaffInterviewsPage() {
  await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const [interviews, open] = await Promise.all([
    supabase
      .from("interviews")
      .select("id, application_id, seeker_id, client_id, scheduled_at, duration_minutes, format, location_or_link, status, notes, applications(job_title, company, status)")
      .order("scheduled_at", { ascending: false })
      .limit(300),
    supabase
      .from("applications")
      .select("id, seeker_id, job_title, company, job_orders(client_id, title)")
      .not("job_order_id", "is", null)
      .in("status", ["reviewing", "interview", "offer"])
      .order("status_changed_at", { ascending: false })
      .limit(200),
  ]);
  const rows = interviews.data ?? [];
  const apps = open.data ?? [];
  const { people, error: peopleError } = await loadPeople([...rows.flatMap((r) => [r.seeker_id, r.client_id]), ...apps.flatMap((a) => [a.seeker_id, a.job_orders?.client_id])]);
  const now = new Date();
  const upcoming = rows.filter((r) => r.status === "scheduled" && new Date(r.scheduled_at) >= now).at(-1);

  return (
    <BackOfficePage title="Interviews" description="Schedule interviews and record how they went. Times are Central.">
      <LoadError message={loadError(interviews.error ?? open.error ?? peopleError, "Could not load interviews.")} />
      {!interviews.error && (
        <InterviewsBoard
          now={now.toISOString()}
          initialDay={zonedDateKey(upcoming ? new Date(upcoming.scheduled_at) : now)}
          applications={apps.map((a) => ({
            id: a.id,
            label: `${personName(people, a.seeker_id)} (${people.get(a.seeker_id)?.code ?? "—"}) · ${a.job_orders?.title ?? a.job_title} · ${a.job_orders ? companyName(people, a.job_orders.client_id) : a.company}`,
          }))}
          interviews={rows.map((r) => ({
            id: r.id,
            applicationId: r.application_id,
            name: personName(people, r.seeker_id),
            code: people.get(r.seeker_id)?.code ?? "",
            title: r.applications?.job_title ?? "—",
            company: r.client_id ? companyName(people, r.client_id) : (r.applications?.company ?? "—"),
            closed: ["hired", "declined", "withdrawn"].includes(r.applications?.status ?? ""),
            scheduledAt: r.scheduled_at,
            durationMinutes: r.duration_minutes,
            format: r.format,
            link: r.location_or_link,
            status: r.status,
            notes: r.notes,
          }))}
        />
      )}
    </BackOfficePage>
  );
}
