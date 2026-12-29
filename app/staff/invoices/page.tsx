import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadInvoiceOptions, toStaffInvoice } from "@/lib/backoffice/invoices";
import { loadStaffInvoices } from "@/lib/data/backoffice";
import { formatMoney } from "@/lib/format";
import { isUnpaid } from "@/lib/invoices";
import { StaffBillingNav } from "@/components/space/backoffice/billing-nav";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { InvoiceHeaderActions, StaffInvoices } from "@/components/space/backoffice/staff-invoices";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";
import { StatCards } from "@/components/space/statistics-06/stat-cards";

export const metadata: Metadata = { title: "Invoices" };

export default async function StaffInvoicesPage() {
  await requireRole(["staff", "admin"]);
  const [result, { options, error }] = await Promise.all([loadStaffInvoices(), loadInvoiceOptions()]);
  const invoices = result.ok ? result.data.map(toStaffInvoice) : [];
  const total = (match: (s: string) => boolean) => formatMoney(invoices.filter((i) => match(i.status)).reduce((t, i) => t + i.amount, 0));
  return (
    <BackOfficePage title="Invoices" description="Create and review draft invoices and send them to employers." actions={<InvoiceHeaderActions options={options} />}>
      <StaffBillingNav current="/staff/invoices" />
      <LoadError message={result.ok ? error : result.error} />
      {result.ok &&
        (invoices.length === 0 ? (
          <EmptyState title="No invoices yet" description="Create an invoice, or let hires and billed timesheets create them." action={{ label: "Open timesheets", href: "/staff/timesheets" }} />
        ) : (
          <>
            <StatCards
              className="xl:grid-cols-4"
              items={[
                { title: "Drafts", value: total((s) => s === "draft"), art: "reports" },
                { title: "Unpaid", value: total(isUnpaid), art: "payroll" },
                { title: "Overdue", value: total((s) => s === "overdue"), art: "events" },
                { title: "Paid", value: total((s) => s === "paid"), art: "bank" },
              ]}
            />
            <StaffInvoices invoices={invoices} />
          </>
        ))}
    </BackOfficePage>
  );
}
