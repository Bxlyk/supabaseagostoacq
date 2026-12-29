import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { formatDate, formatMoney } from "@/lib/format";
import { INVOICE_COLUMNS, isUnpaid, parseLines, type Invoice } from "@/lib/invoices";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { BillingNav } from "@/components/space/employer-billing/billing-nav";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError, PageHeading, Panel } from "@/components/space/kit/page";
import { InvoiceLines, InvoiceStatus, InvoiceTable } from "@/components/space/table-02/invoice-table";

export const metadata: Metadata = { title: "Invoices" };

export default async function EmployerInvoicesPage() {
  const user = await requireRole(["client"]);
  const supabase = await createClient();
  const api = supabase.schema("api");
  const [rows, jobs, placements] = await Promise.all([
    supabase.from("invoices").select(INVOICE_COLUMNS).eq("client_id", user.id).neq("status", "draft").order("created_at", { ascending: false }).limit(200),
    api.rpc("employer_job_orders"),
    api.rpc("employer_placements"),
  ]);
  const titles = new Map((jobs.data ?? []).map((j) => [j.job_order_id, j.title]));
  const codes = new Map((placements.data ?? []).map((p) => [p.placement_id, p.candidate_code]));
  const invoices: Invoice[] = (rows.data ?? []).map((r) => {
    const lines = parseLines(r.line_items);
    return {
      id: r.id,
      number: r.invoice_number,
      description: r.description,
      amount: r.amount,
      status: r.status ?? "sent",
      type: r.invoice_type,
      dueDate: r.due_date,
      issuedAt: r.sent_at ?? r.created_at,
      paidAt: r.paid_at,
      jobOrderId: r.job_order_id,
      jobTitle: r.job_order_id ? (titles.get(r.job_order_id) ?? null) : null,
      candidateCode: (r.placement_id ? codes.get(r.placement_id) : null) ?? lines.find((l) => l.candidateCode)?.candidateCode ?? null,
      lines,
    };
  });
  const unpaid = invoices.filter((i) => isUnpaid(i.status)).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const next = unpaid[0];

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Invoices" description="Placement fees and weekly timesheet billing." />
      <BillingNav current="/employer/invoices" />
      <LoadError message={loadError(rows.error ?? jobs.error ?? placements.error, "Could not load your invoices.")} />
      {next && (
        <Panel eyebrow={`Next due · ${next.number}`} title={formatMoney(next.amount)} action={<InvoiceStatus status={next.status} />}>
          <p className="text-sm text-muted-foreground">
            Due {formatDate(next.dueDate)}
            {next.jobTitle ? ` · ${next.jobTitle}` : ""}
            {next.candidateCode ? ` · ${next.candidateCode}` : ""}
            {unpaid.length > 1 ? ` · ${formatMoney(unpaid.reduce((t, i) => t + i.amount, 0))} unpaid across ${unpaid.length} invoices` : ""}
          </p>
          <InvoiceLines invoice={next} />
          <p className="text-sm text-muted-foreground">
            Questions about this invoice?{" "}
            <LinkButton href="/employer/messages" variant="link" className="h-auto px-0">
              Message Bria
            </LinkButton>
          </p>
        </Panel>
      )}
      {!rows.error &&
        (invoices.length === 0 ? (
          <EmptyState title="No invoices yet" description="Invoices appear here once Bria sends them." action={{ label: "View timesheets", href: "/employer/timesheets" }} />
        ) : (
          <InvoiceTable invoices={invoices} jobHref="/employer/jobs" />
        ))}
    </div>
  );
}
