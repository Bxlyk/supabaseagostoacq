import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyName, loadPeople } from "@/lib/backoffice/people";
import { formatMoney } from "@/lib/format";
import { INVOICE_COLUMNS, isUnpaid, parseLines, type Invoice } from "@/lib/invoices";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { StaffBillingNav } from "@/components/space/backoffice/billing-nav";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { StaffInvoices } from "@/components/space/backoffice/staff-invoices";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";
import { StatCards } from "@/components/space/statistics-06/stat-cards";

export const metadata: Metadata = { title: "Invoices" };

export default async function StaffInvoicesPage() {
  await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select(`${INVOICE_COLUMNS}, client_id, job_orders(title), placements!invoices_placement_id_fkey(seeker_id)`)
    .order("created_at", { ascending: false })
    .limit(300);
  const rows = data ?? [];
  const { people, error: peopleError } = await loadPeople(rows.flatMap((r) => [r.client_id, r.placements?.seeker_id]));
  const invoices: Invoice[] = rows.map((r) => {
    const lines = parseLines(r.line_items);
    return {
      id: r.id,
      number: r.invoice_number,
      description: r.description,
      amount: r.amount,
      status: r.status ?? "draft",
      type: r.invoice_type,
      dueDate: r.due_date,
      issuedAt: r.sent_at ?? r.created_at,
      paidAt: r.paid_at,
      jobOrderId: r.job_order_id,
      jobTitle: r.job_orders?.title ?? null,
      candidateCode: (r.placements ? people.get(r.placements.seeker_id)?.code : null) ?? lines.find((l) => l.candidateCode)?.candidateCode ?? null,
      lines,
      client: companyName(people, r.client_id),
    };
  });
  const total = (match: (s: string) => boolean) => formatMoney(invoices.filter((i) => match(i.status)).reduce((t, i) => t + i.amount, 0));
  return (
    <BackOfficePage title="Invoices" description="Review draft invoices and send them to employers.">
      <StaffBillingNav current="/staff/invoices" />
      <LoadError message={loadError(error ?? peopleError, "Could not load invoices.")} />
      {!error &&
        (invoices.length === 0 ? (
          <EmptyState title="No invoices yet" description="Hires and billed timesheets create invoices." action={{ label: "Open timesheets", href: "/staff/timesheets" }} />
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
