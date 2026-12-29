import type { Json } from "@/lib/supabase/database.types";

export type InvoiceLine = { description: string; candidateCode: string | null; quantity: number | null; unitPrice: number | null; amount: number | null };

export type Invoice = {
  id: string;
  number: string;
  description: string | null;
  amount: number;
  status: string;
  type: string;
  dueDate: string | null;
  issuedAt: string | null;
  paidAt: string | null;
  jobOrderId: string | null;
  jobTitle: string | null;
  candidateCode: string | null;
  lines: InvoiceLine[];
  client?: string;
};

export const INVOICE_COLUMNS = "id, invoice_number, description, amount, status, invoice_type, due_date, created_at, sent_at, paid_at, job_order_id, placement_id, line_items";

const n = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const s = (v: unknown) => (typeof v === "string" && v ? v : null);

export function parseLines(value: Json | null): InvoiceLine[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    return [{ description: s(item.description) ?? "Line item", candidateCode: s(item.candidate_code), quantity: n(item.quantity), unitPrice: n(item.unit_price), amount: n(item.amount) }];
  });
}

export function isUnpaid(status: string | null) {
  return status === "sent" || status === "overdue";
}
