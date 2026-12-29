import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadEmployerInterviews } from "@/lib/data/employer";
import { splitInterviews } from "@/lib/employer/data";
import { interviewColor } from "@/lib/interviews";
import { EventCalendar } from "@/components/space/calendar-08/event-calendar";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError, PageHeading } from "@/components/space/kit/page";
import { ScheduleWidget } from "@/components/space/widget-14/schedule-widget";

export const metadata: Metadata = { title: "Interviews" };

export default async function EmployerInterviewsPage() {
  await requireRole(["client"]);
  const result = await loadEmployerInterviews();
  const rows = result.ok ? result.data : [];
  const { upcoming, past } = splitInterviews(rows);
  const focus = upcoming[0]?.at ?? past[0]?.at;
  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Interviews"
        description="Bria schedules interviews with the candidates you approve. Times are Central."
        actions={
          <LinkButton href="/employer/messages" variant="outline">
            Message Bria
          </LinkButton>
        }
      />
      <LoadError message={result.ok ? null : result.error} />
      {result.ok &&
        (rows.length === 0 ? (
          <EmptyState title="No interviews yet" description="Approve a candidate and Bria will set one up." action={{ label: "Review candidates", href: "/employer/candidates" }} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[22rem_1fr] lg:items-start">
            <EventCalendar
              initialDay={zonedDateKey(focus ? new Date(focus) : new Date())}
              events={rows
                .filter((r) => r.status !== "cancelled")
                .map((r) => ({ id: r.interview_id, title: `${r.candidate_code} · ${r.job_title}`, start: r.scheduled_at, minutes: r.duration_minutes, color: interviewColor(r.format) }))}
            />
            <ScheduleWidget title="Schedule" description={`${upcoming.length} upcoming`} upcoming={upcoming} past={past} />
          </div>
        ))}
    </div>
  );
}
