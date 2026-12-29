import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyOf, nameOf } from "@/lib/backoffice/people";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadInterviewCalendar, loadPipeline } from "@/lib/data/backoffice";
import { InterviewsBoard } from "@/components/space/backoffice/interviews-board";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Interviews" };

const DAY = 86_400_000;

export default async function StaffInterviewsPage() {
  await requireRole(["staff", "admin"]);
  const now = new Date();
  const [calendar, pipeline] = await Promise.all([
    loadInterviewCalendar({ from: new Date(now.getTime() - 120 * DAY).toISOString(), to: new Date(now.getTime() + 270 * DAY).toISOString(), includeCancelled: true }),
    loadPipeline(),
  ]);
  const rows = calendar.ok ? [...calendar.data].reverse() : [];
  const apps = (pipeline.ok ? pipeline.data : []).filter((a) => ["reviewing", "interview", "offer"].includes(a.status ?? ""));
  const upcoming = rows.filter((r) => r.status === "scheduled" && new Date(r.scheduled_at) >= now).at(-1);

  return (
    <BackOfficePage title="Interviews" description="Schedule interviews and record how they went. Times are Central.">
      <LoadError message={!calendar.ok ? calendar.error : !pipeline.ok ? pipeline.error : null} />
      {calendar.ok && (
        <InterviewsBoard
          now={now.toISOString()}
          initialDay={zonedDateKey(upcoming ? new Date(upcoming.scheduled_at) : now)}
          applications={apps.map((a) => ({
            id: a.id,
            label: `${nameOf(a.candidate)} (${a.candidate?.candidateCode ?? "—"}) · ${a.jobTitle} · ${a.employer ? companyOf(a.employer) : a.company}`,
          }))}
          interviews={rows.map((r) => ({
            id: r.id,
            applicationId: r.application_id,
            name: nameOf(r.candidate),
            code: r.candidate?.candidateCode ?? "",
            title: r.jobTitle ?? "—",
            company: r.client_id ? companyOf(r.employer) : (r.company ?? "—"),
            closed: ["hired", "declined", "withdrawn"].includes(r.applicationStatus ?? ""),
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
