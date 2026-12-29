import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { candidateLabel, companyOf, loadStaff, nameOf } from "@/lib/backoffice/people";
import { loadStaffJobOrder } from "@/lib/data/backoffice";
import { formatDate, formatDateTime, formatPay, humanize } from "@/lib/format";
import { isOpenJobOrder } from "@/lib/job-orders";
import { Badge } from "@/components/ui/badge";
import { JobOrderControls } from "@/components/space/backoffice/job-order-controls";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { AddCandidate, AddMatch, CancelStaffJobOrder, EditStaffJobOrder, JobOrderRecruiter } from "@/components/space/backoffice/staff-job-order";
import { JobOrderStatusBar } from "@/components/space/job-orders/status-bar";
import { LinkButton } from "@/components/space/kit/link-button";
import { Detail, LoadError, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Job order" };

export default async function StaffJobOrderPage({ params }: PageProps<"/staff/job-orders/[id]">) {
  await requireRole(["staff", "admin"]);
  const { id } = await params;
  const [result, team] = await Promise.all([loadStaffJobOrder(id), loadStaff()]);
  if (!result.ok) {
    if (result.error === "Job order not found.") notFound();
    return <div className="p-6"><LoadError message={result.error} /></div>;
  }
  const { jobOrder: o, pipeline, matches, placements, interviews } = result.data;
  const status = o.status ?? "received";
  const open = isOpenJobOrder(status);
  const top = matches.slice(0, 10);

  return (
    <BackOfficePage
      title={o.title}
      back={{ href: "/staff/job-orders", label: "Job orders" }}
      eyebrow={<StatusBadge status={status} />}
      description={`${companyOf(o.employer)} · opened ${formatDate(o.created_at)}`}
      actions={
        <>
          <EditStaffJobOrder
            id={id}
            initial={{
              title: o.title,
              jobType: o.job_type ?? "",
              openings: o.openings,
              payMin: o.pay_min,
              payMax: o.pay_max,
              payPeriod: o.pay_period,
              startDate: o.start_date,
              location: o.location,
              requirements: o.requirements,
              description: o.description,
              requiredSkills: o.required_skills,
              urgency: o.urgency,
            }}
          />
          {open && <CancelStaffJobOrder id={id} title={o.title} />}
        </>
      }
    >
      <LoadError message={team.error?.message} />
      <Panel title="Status">
        <JobOrderStatusBar status={status} />
        {o.cancelled_reason && <p className="text-sm text-muted-foreground">Cancelled: {o.cancelled_reason}</p>}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <JobOrderControls key={status} id={id} status={status} />
          <JobOrderRecruiter id={id} staff={team.staff} value={o.assigned_staff_id} />
        </div>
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
            <Detail label="Employer contact">
              <Link href={`/staff/people/${o.client_id}`} className="text-brand hover:underline">
                {nameOf(o.employer)}
              </Link>
            </Detail>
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
          <Panel
            title="Applicants"
            action={
              <div className="flex flex-wrap gap-2">
                {open && <AddCandidate jobOrderId={id} />}
                <LinkButton href={`/staff/pipeline?job=${id}`} variant="outline" size="sm">Pipeline</LinkButton>
              </div>
            }
          >
            {pipeline.length === 0 && <p className="text-sm text-muted-foreground">No applicants yet.</p>}
            <ul className="flex flex-col gap-2">
              {pipeline.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
                  <Link href={`/staff/pipeline/${a.id}`} className="font-medium hover:underline">{candidateLabel(a.candidate)}</Link>
                  <span className="flex gap-1">
                    <StatusBadge status={a.status} />
                    {a.review && <StatusBadge status={a.review.decision} label={`Employer: ${humanize(a.review.decision)}`} />}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Top matches" eyebrow="Not yet in the pipeline">
            {top.length === 0 && <p className="text-sm text-muted-foreground">No new matches. Move the role to Sourcing to match seekers.</p>}
            <ul className="flex flex-col gap-2">
              {top.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link href={`/staff/people/${m.seeker_id}`} className="min-w-0 flex-1 truncate hover:underline">{candidateLabel(m.candidate)}</Link>
                  <span className="num shrink-0 text-muted-foreground">{m.match_percentage ?? "—"}%</span>
                  {open && <AddMatch jobOrderId={id} seekerId={m.seeker_id} name={nameOf(m.candidate)} />}
                </li>
              ))}
            </ul>
          </Panel>
          {placements.length > 0 && (
            <Panel title="Placements">
              <ul className="flex flex-col gap-2">
                {placements.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <Link href={`/staff/placements/${p.id}`} className="font-medium hover:underline">{candidateLabel(p.candidate)}</Link>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      {formatDate(p.hire_date)} <StatusBadge status={p.status} />
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {interviews.length > 0 && (
            <Panel title="Interviews">
              <ul className="flex flex-col gap-2">
                {interviews.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{nameOf(i.candidate)}</span>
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
