import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { loadInvoiceOptions, toStaffInvoice } from "@/lib/backoffice/invoices";
import { candidateLabel, nameOf } from "@/lib/backoffice/people";
import { loadStaffInvoice } from "@/lib/data/backoffice";
import { formatDate, formatMoney, humanize } from "@/lib/format";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { InvoiceActions } from "@/components/space/backoffice/staff-invoices";
import { Detail, LoadError, Panel } from "@/components/space/kit/page";
import { InvoiceLines, InvoiceStatus } from "@/components/space/table-02/invoice-table";

export const metadata: Metadata = { title: "Invoice" };

export default async function StaffInvoicePage({ params }: PageProps<"/staff/invoices/[id]">) {
  const user = await requireRole(["staff", "admin"]);
  const { id } = await params;
  const [result, { options, error }] = await Promise.all([loadStaffInvoice(id), loadInvoiceOptions()]);
  if (!result.ok) {
    if (result.error === "Invoice not found.") notFound();
    return <div className="p-6"><LoadError message={result.error} /></div>;
  }
  const d = result.data;
  const invoice = toStaffInvoice({ ...d.invoice, employer: d.employer, jobTitle: d.jobTitle, candidate: d.candidate });
  return (
    <BackOfficePage title={`Invoice ${invoice.number}`} back={{ href: "/staff/invoices", label: "Invoices" }} eyebrow={<InvoiceStatus status={invoice.status} />} description={invoice.description ?? humanize(invoice.type)}>
      <LoadError message={error} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Lines">
            <InvoiceLines invoice={invoice} />
          </Panel>
          {d.timesheets.length > 0 && (
            <Panel title="Billed weeks">
              <ul className="flex flex-col gap-2 text-sm">
                {d.timesheets.map((t) => (
                  <li key={t.id} className="flex justify-between gap-2">
                    <span>Week of {formatDate(t.week_start)}</span>
                    <span className="num text-muted-foreground">{t.hours} h</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={formatMoney(invoice.amount)} eyebrow="Total">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Detail label="Client">
                <Link href={`/staff/people/${invoice.clientId}`} className="text-brand hover:underline">{invoice.client}</Link>
              </Detail>
              <Detail label="Type">{humanize(invoice.type)}</Detail>
              <Detail label="Issued">{formatDate(invoice.issuedAt)}</Detail>
              <Detail label={invoice.paidAt ? "Paid" : "Due"}>{formatDate(invoice.paidAt ?? invoice.dueDate)}</Detail>
              <Detail label="Billing email"><span className="break-all">{d.billingEmail ?? "—"}</span></Detail>
              <Detail label="Created by">{nameOf(d.createdBy, "System")}</Detail>
              {invoice.jobOrderId && (
                <Detail label="Job order">
                  <Link href={`/staff/job-orders/${invoice.jobOrderId}`} className="text-brand hover:underline">{invoice.jobTitle ?? "Job order"}</Link>
                </Detail>
              )}
              {invoice.placementId && (
                <Detail label="Placement">
                  <Link href={`/staff/placements/${invoice.placementId}`} className="text-brand hover:underline">{candidateLabel(d.candidate)}</Link>
                </Detail>
              )}
            </dl>
          </Panel>
          <Panel title="Actions">
            <InvoiceActions invoice={invoice} options={options} isAdmin={user.role === "admin"} />
          </Panel>
        </div>
      </div>
    </BackOfficePage>
  );
}
