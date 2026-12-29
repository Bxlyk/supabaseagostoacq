import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { companyOf, nameOf } from "@/lib/backoffice/people";
import { loadPlacement } from "@/lib/data/backoffice";
import { formatDate, formatMoney, formatPay, humanize } from "@/lib/format";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { PlacementRatesButton, PlacementStatusButton } from "@/components/space/backoffice/placement-controls";
import { Detail, LoadError, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Placement" };

export default async function PlacementPage({ params }: PageProps<"/staff/placements/[id]">) {
  const user = await requireRole(["staff", "admin"]);
  const { id } = await params;
  const result = await loadPlacement(id);
  if (!result.ok) {
    if (result.error === "Placement not found.") notFound();
    return <div className="p-6"><LoadError message={result.error} /></div>;
  }
  const d = result.data;
  const p = d.placement;
  const admin = user.role === "admin";
  const name = nameOf(d.candidate);
  const hourly = p.billing_type === "timesheet";
  return (
    <BackOfficePage
      title={name}
      back={admin ? { href: "/admin/hires", label: "Mark as hired" } : { href: `/staff/job-orders/${p.job_order_id}`, label: "Job order" }}
      eyebrow={<StatusBadge status={p.status} />}
      description={`${d.jobTitle ?? "Placement"} at ${companyOf(d.employer)}`}
      actions={
        admin && (
          <>
            <PlacementRatesButton placement={{ id, name, billRate: p.bill_rate, payRate: p.pay_rate, payPeriod: p.pay_period, hourly }} />
            <PlacementStatusButton id={id} name={name} status={p.status} />
          </>
        )
      }
    >
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Panel title="Details">
          <dl className="grid grid-cols-2 gap-4">
            <Detail label="Candidate"><Link href={`/staff/people/${p.seeker_id}`} className="text-brand hover:underline">{d.candidate?.candidateCode ?? name}</Link></Detail>
            <Detail label="Employer"><Link href={`/staff/people/${p.client_id}`} className="text-brand hover:underline">{companyOf(d.employer)}</Link></Detail>
            <Detail label="Job order"><Link href={`/staff/job-orders/${p.job_order_id}`} className="text-brand hover:underline">{d.jobTitle ?? "Job order"}</Link></Detail>
            <Detail label="Application"><Link href={`/staff/pipeline/${p.application_id}`} className="text-brand hover:underline">View application</Link></Detail>
            <Detail label="Hired">{formatDate(p.hire_date)}</Detail>
            <Detail label="Start date">{formatDate(p.start_date)}</Detail>
            <Detail label="Job type">{p.job_type}</Detail>
            <Detail label="Billing">{humanize(p.billing_type)}</Detail>
            <Detail label="Pay">{formatPay(p.pay_rate, p.pay_rate, p.pay_period)}</Detail>
            <Detail label={hourly ? "Bill rate" : "Placement fee"}>{hourly ? (p.bill_rate != null ? `${formatMoney(p.bill_rate)}/hour` : "Not set") : formatMoney(p.fee_amount)}</Detail>
            <Detail label="Recorded by">{nameOf(d.recordedBy, "—")}</Detail>
            <Detail label="Status since">{formatDate(p.status_date)}</Detail>
          </dl>
        </Panel>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Status history">
            {d.history.length === 0 && <p className="text-sm text-muted-foreground">No changes yet.</p>}
            <ul className="flex flex-col gap-3">
              {d.history.map((h) => (
                <li key={h.id} className="flex flex-col gap-1 text-sm">
                  <span className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={h.status} />
                    <span className="text-muted-foreground">{formatDate(h.status_date)} · {nameOf(h.changedBy, "System")}</span>
                  </span>
                  {h.note && <p className="whitespace-pre-line">{h.note}</p>}
                </li>
              ))}
            </ul>
          </Panel>
          {d.timesheets.length > 0 && (
            <Panel title="Timesheets">
              <ul className="flex flex-col gap-2 text-sm">
                {d.timesheets.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>Week of {formatDate(t.week_start)} · {t.hours} h</span>
                    <StatusBadge status={t.status} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title="Invoices">
            {d.invoices.length === 0 && <p className="text-sm text-muted-foreground">No invoices linked to this placement.</p>}
            <ul className="flex flex-col gap-2 text-sm">
              {d.invoices.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/staff/invoices/${i.id}`} className="font-medium hover:underline">{i.invoice_number} · {formatMoney(i.amount)}</Link>
                  <StatusBadge status={i.status} />
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </BackOfficePage>
  );
}
