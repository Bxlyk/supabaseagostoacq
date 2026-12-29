import "server-only";
import type { InvoiceOptions, StaffInvoice } from "@/components/space/backoffice/staff-invoices";
import { candidateLabel, companyOf } from "@/lib/backoffice/people";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadEmployerOptions, loadJobOrderOptions, loadPlacements, type loadStaffInvoices } from "@/lib/data/backoffice";
import { parseLines } from "@/lib/invoices";

type Loaded = Extract<Awaited<ReturnType<typeof loadStaffInvoices>>, { ok: true }>["data"][number];

export function toStaffInvoice(r: Loaded): StaffInvoice {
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
    jobTitle: r.jobTitle,
    candidateCode: r.candidate?.candidateCode ?? lines.find((l) => l.candidateCode)?.candidateCode ?? null,
    lines,
    client: companyOf(r.employer),
    clientId: r.client_id,
    placementId: r.placement_id,
  };
}

export async function loadInvoiceOptions(): Promise<{ options: InvoiceOptions; error: string | null }> {
  const [clients, jobs, placements] = await Promise.all([loadEmployerOptions(), loadJobOrderOptions(), loadPlacements()]);
  return {
    error: !clients.ok ? clients.error : !jobs.ok ? jobs.error : !placements.ok ? placements.error : null,
    options: {
      defaultDue: zonedDateKey(new Date(Date.now() + 14 * 86_400_000)),
      clients: clients.ok ? clients.data.map((c) => ({ value: c.id, label: c.company })) : [],
      jobs: jobs.ok ? jobs.data.map((j) => ({ value: j.id, label: j.title, clientId: j.clientId })) : [],
      placements: placements.ok
        ? placements.data.map((p) => ({ value: p.id, label: `${candidateLabel(p.candidate)} · ${p.jobTitle ?? "Placement"}`, clientId: p.client_id, jobOrderId: p.job_order_id, code: p.candidate?.candidateCode ?? null }))
        : [],
    },
  };
}
