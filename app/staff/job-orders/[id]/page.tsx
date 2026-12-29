import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { companyName, loadPeople, personName } from "@/lib/backoffice/people";
import { JOB_ORDER_COLUMNS } from "@/lib/employer/job-order";
import { formatDate, formatDateTime, formatPay, humanize, isUuid } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { JobOrderControls } from "@/components/space/backoffice/job-order-controls";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { JobOrderStatusBar } from "@/components/space/job-orders/status-bar";
import { LinkButton } from "@/components/space/kit/link-button";
import { Detail, LoadError, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Job order" };

export default async function StaffJobOrderPage({ params }: PageProps<"/staff/job-orders/[id]">) {
  await requireRole(["staff", "admin"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [order, apps, reviews, matches, interviews] = await Promise.all([
    supabase.from("job_orders").select(`${JOB_ORDER_COLUMNS}, client_id, assigned_staff_id`).eq("id", id).maybeSingle(),
    supabase.from("applications").select("id, seeker_id, status, applied_at").eq("job_order_id", id).order("applied_at", { ascending: false }),
    supabase.from("candidate_reviews").select("id, application_id, decision").eq("job_order_id", id),
    supabase.from("job_matches").select("id, seeker_id, match_percentage, qualification_tag, applied_at").eq("job_order_id", id).order("match_percentage", { ascending: false }).limit(10),
    supabase.from("interviews").select("id, seeker_id, scheduled_at, status").eq("job_order_id", id).order("scheduled_at", { ascending: false }),
  ]);
  if (order.error) return <div className="p-6"><LoadError message={loadError(order.error, "Could not load this job order.")} /></div>;
  const o = order.data;
  if (!o) notFound();
  const { people, error: peopleError } = await loadPeople([
    o.client_id,
    o.assigned_staff_id,
    ...(apps.data ?? []).map((a) => a.seeker_id),
    ...(matches.data ?? []).map((m) => m.seeker_id),
    ...(interviews.data ?? []).map((i) => i.seeker_id),
  ]);
  const reviewByApp = new Map((reviews.data ?? []).map((r) => [r.application_id, r]));
  const status = o.status ?? "received";
  const label = (sid: string) => `${personName(people, sid)} · ${people.get(sid)?.code ?? ""}`;

  return (
    <BackOfficePage
      title={o.title}
      back={{ href: "/staff/job-orders", label: "Job orders" }}
      eyebrow={<StatusBadge status={status} />}
      description={`${companyName(people, o.client_id)} · opened ${formatDate(o.created_at)}`}
    >
      <LoadError message={loadError(apps.error ?? reviews.error ?? matches.error ?? interviews.error ?? peopleError, "Could not load this job order's pipeline.")} />
      <Panel title="Status">
        <JobOrderStatusBar status={status} />
        {o.cancelled_reason && <p className="text-sm text-muted-foreground">Cancelled: {o.cancelled_reason}</p>}
        <JobOrderControls key={status} id={id} status={status} />
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Details">
          <dl className="grid grid-cols-2 gap-4">
            <Detail label="Job type">{o.job_type ?? "—"}</Detail>
            <Detail label="Pay">{formatPay(o.pay_min, o.pay_max, o.pay_period)}</Detail>
            <Detail label="Openings">{`${o.openings_filled} of ${o.openings} filled`}</Detail>
            <Detail label="Start date">{formatDate(o.start_date)}</Detail>
            <Detail label="Location">{o.location ?? "—"}</Detail>
            <Detail label="Urgency">{humanize(o.urgency)}</Detail>
            <Detail label="Recruiter">{o.assigned_staff_id ? personName(people, o.assigned_staff_id) : "Unassigned"}</Detail>
            <Detail label="Employer contact">{personName(people, o.client_id)}</Detail>
          </dl>
          {o.required_skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {o.required_skills.map((s) => (
                <Badge key={s} variant="outline">{s}</Badge>
              ))}
            </div>
          )}
          {o.requirements && <p className="text-sm whitespace-pre-line text-muted-foreground">{o.requirements}</p>}
          {o.description && <p className="text-sm whitespace-pre-line text-muted-foreground">{o.description}</p>}
        </Panel>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Applicants" action={<LinkButton href={`/staff/pipeline?job=${id}`} variant="outline" size="sm">Pipeline</LinkButton>}>
            {(apps.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">No applicants yet.</p>}
            <ul className="flex flex-col gap-2">
              {(apps.data ?? []).map((a) => {
                const review = reviewByApp.get(a.id);
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
                    <Link href={`/staff/pipeline/${a.id}`} className="font-medium hover:underline">{label(a.seeker_id)}</Link>
                    <span className="flex gap-1">
                      <StatusBadge status={a.status} />
                      {review && <StatusBadge status={review.decision} label={`Employer: ${humanize(review.decision)}`} />}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <Panel title="Top matches">
            {(matches.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">No matches yet. Move the role to Sourcing to match seekers.</p>}
            <ul className="flex flex-col gap-2">
              {(matches.data ?? []).map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{label(m.seeker_id)}</span>
                  <span className="num shrink-0 text-muted-foreground">{m.match_percentage ?? "—"}%</span>
                </li>
              ))}
            </ul>
          </Panel>
          {(interviews.data ?? []).length > 0 && (
            <Panel title="Interviews">
              <ul className="flex flex-col gap-2">
                {(interviews.data ?? []).map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{personName(people, i.seeker_id)}</span>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      {formatDateTime(i.scheduled_at)} <StatusBadge status={i.status} />
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </BackOfficePage>
  );
}
