import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { loadEmployerJobOrder } from "@/lib/employer/job-order";
import { formatDate, formatDateTime, formatPay, humanize, isUuid } from "@/lib/format";
import { isOpenJobOrder } from "@/lib/job-orders";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { CancelJobOrder } from "@/components/space/employer-jobs/cancel-job-order";
import { JobOrderStatusBar } from "@/components/space/job-orders/status-bar";
import { LinkButton } from "@/components/space/kit/link-button";
import { Detail, LoadError, PageHeading, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Job order" };

export default async function EmployerJobOrderPage({ params }: PageProps<"/employer/jobs/[id]">) {
  const user = await requireRole(["client"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const api = supabase.schema("api");
  const [order, summaries, reviews, interviews, placements] = await Promise.all([
    loadEmployerJobOrder(id, user.id),
    api.rpc("employer_job_orders"),
    api.rpc("employer_review_queue"),
    api.rpc("employer_interviews"),
    api.rpc("employer_placements"),
  ]);
  if (order.error) return <LoadError message={loadError(order.error, "Could not load this job order.")} />;
  const o = order.data;
  if (!o) notFound();
  const summary = summaries.data?.find((s) => s.job_order_id === id);
  const candidates = (reviews.data ?? []).filter((r) => r.job_order_id === id);
  const meetings = (interviews.data ?? []).filter((i) => i.job_order_id === id);
  const hires = (placements.data ?? []).filter((p) => p.job_order_id === id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title={o.title}
        back={{ href: "/employer/jobs", label: "Job orders" }}
        eyebrow={<StatusBadge status={o.status} />}
        description={`Opened ${formatDate(o.created_at)} · status updated ${formatDate(o.status_changed_at)}`}
        actions={
          <>
            {o.status === "received" && (
              <LinkButton href={`/employer/jobs/${id}/edit`} variant="outline">
                <Pencil /> Edit
              </LinkButton>
            )}
            {isOpenJobOrder(o.status) && <CancelJobOrder id={id} title={o.title} />}
          </>
        }
      />
      <LoadError message={loadError(summaries.error ?? reviews.error ?? interviews.error ?? placements.error, "Could not load the pipeline for this role.")} />

      <Panel title="Progress">
        <JobOrderStatusBar status={o.status} />
        {o.cancelled_reason && <p className="text-sm text-muted-foreground">Reason: {o.cancelled_reason}</p>}
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Detail label="Openings filled">{`${o.openings_filled} of ${o.openings}`}</Detail>
          <Detail label="Submitted">{summary?.candidates_submitted ?? 0}</Detail>
          <Detail label="Approved">{summary?.candidates_approved ?? 0}</Detail>
          <Detail label="Upcoming interviews">{summary?.interviews_upcoming ?? 0}</Detail>
        </dl>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Panel title="Role details">
          <dl className="grid grid-cols-2 gap-4">
            <Detail label="Job type">{o.job_type ?? "—"}</Detail>
            <Detail label="Pay">{formatPay(o.pay_min, o.pay_max, o.pay_period)}</Detail>
            <Detail label="Start date">{formatDate(o.start_date)}</Detail>
            <Detail label="Location">{o.location ?? "—"}</Detail>
            <Detail label="Urgency">{humanize(o.urgency)}</Detail>
          </dl>
          {o.required_skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {o.required_skills.map((s) => (
                <Badge key={s} variant="outline">
                  {s}
                </Badge>
              ))}
            </div>
          )}
          {o.requirements && (
            <div>
              <h3 className="text-sm font-semibold">Requirements</h3>
              <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{o.requirements}</p>
            </div>
          )}
          {o.description && (
            <div>
              <h3 className="text-sm font-semibold">Description</h3>
              <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{o.description}</p>
            </div>
          )}
          {isOpenJobOrder(o.status) && o.status !== "received" && (
            <p className="text-sm text-muted-foreground">
              Need a change? <LinkButton href="/employer/messages" variant="link" className="h-auto px-0">Message Bria</LinkButton>
            </p>
          )}
        </Panel>

        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            title="Candidates"
            action={
              (summary?.candidates_waiting ?? 0) > 0 && (
                <LinkButton href={`/employer/candidates?job=${id}`} size="sm">
                  Review {summary?.candidates_waiting}
                </LinkButton>
              )
            }
          >
            {candidates.length === 0 && <p className="text-sm text-muted-foreground">No candidates submitted yet.</p>}
            <ul className="flex flex-col gap-2">
              {candidates.map((c) => (
                <li key={c.review_id} className="flex items-center justify-between gap-2 rounded-2xl bg-muted/60 px-3 py-2">
                  <span className="num text-sm font-semibold">{c.candidate_code}</span>
                  <span className="flex items-center gap-2">
                    {c.match_percentage != null && <span className="num text-xs text-muted-foreground">{c.match_percentage}%</span>}
                    <StatusBadge status={c.decision} />
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          {meetings.length > 0 && (
            <Panel title="Interviews">
              <ul className="flex flex-col gap-2">
                {meetings.map((i) => (
                  <li key={i.interview_id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="num font-semibold">{i.candidate_code}</span>
                    <span className="text-muted-foreground">{formatDateTime(i.scheduled_at)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {hires.length > 0 && (
            <Panel title="Placements">
              <ul className="flex flex-col gap-2">
                {hires.map((p) => (
                  <li key={p.placement_id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="num font-semibold">{p.candidate_code}</span>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
