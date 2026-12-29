"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { PAY_PERIODS, cents, isDate, isId, isMoney, isNumberIn, isObject, isOptionalId, oneOf, text } from "@/lib/actions/validate";
import { createClient } from "@/lib/supabase/server";

const STAFF = ["staff", "admin"] as const;
const INVOICE_TYPES = ["placement_fee", "other"] as const;
const PLACEMENT_STATUSES = ["started", "did_not_start", "left_during_guarantee", "converted", "ended"] as const;

function refresh() {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
}

// ---------------------------------------------------------------------------
// Timesheets (FE-054)
// ---------------------------------------------------------------------------

/** Staff approve a submitted week on the employer's behalf, or send it back as rejected. */
export async function setTimesheetDecision(timesheetId: string, decision: string, note?: string | null): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(timesheetId)) return fail("Timesheet not found.");
  if (decision !== "approve" && decision !== "reject") return fail("Choose approve or reject.");
  const reason = text(note, 1000);
  if (decision === "reject" && !reason) return fail("Add a note saying what needs fixing.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("timesheets")
    .update(decision === "approve" ? { status: "approved", client_note: reason } : { status: "rejected", client_note: reason, approved_at: null, approved_by: null })
    .eq("id", timesheetId)
    .eq("status", "submitted")
    .select("id");
  if (error) return dbError(error, "Could not update the timesheet.");
  if (!data?.length) return fail("This timesheet is not waiting for approval.");
  refresh();
  return { ok: true };
}

/** Reopens an approved, unbilled week so its hours can be corrected. */
export async function reopenTimesheet(timesheetId: string): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(timesheetId)) return fail("Timesheet not found.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("timesheets")
    .update({ status: "draft", approved_at: null, approved_by: null })
    .eq("id", timesheetId)
    .eq("status", "approved")
    .is("invoice_id", null)
    .select("id");
  if (error) return dbError(error, "Could not reopen the timesheet.");
  if (!data?.length) return fail("Only approved, unbilled timesheets can be reopened.");
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Invoices (FE-054)
// ---------------------------------------------------------------------------

export type InvoiceLineInput = {
  description: string;
  quantity: number;
  unitPrice: number;
  candidateCode?: string | null;
};

export type InvoiceInput = {
  description: string;
  dueDate: string;
  lines: InvoiceLineInput[];
  jobOrderId?: string | null;
  placementId?: string | null;
};

function parseInvoice(input: InvoiceInput) {
  if (!isObject(input)) return "Fill in the invoice.";
  const description = text(input.description, 500);
  if (!description) return "Describe the invoice.";
  if (!isDate(input.dueDate)) return "Pick a due date.";
  if (!isOptionalId(input.jobOrderId) || !isOptionalId(input.placementId)) return "The linked job order or placement is not valid.";
  if (!Array.isArray(input.lines) || input.lines.length === 0 || input.lines.length > 100) return "Add 1 to 100 invoice lines.";

  const lines = [];
  for (const line of input.lines) {
    if (!isObject(line)) return "Check the invoice lines.";
    const lineText = text(line.description, 300);
    if (!lineText) return "Describe each invoice line.";
    if (!isNumberIn(line.quantity, 0.01, 100000) || !isMoney(line.unitPrice)) return "Each line needs a quantity and a price.";
    const code = text(line.candidateCode, 40);
    lines.push({
      description: lineText,
      quantity: line.quantity,
      unit_price: cents(line.unitPrice),
      amount: cents(line.quantity * cents(line.unitPrice)),
      ...(code && { candidate_code: code }),
    });
  }
  const amount = cents(lines.reduce((sum, l) => sum + l.amount, 0));
  if (!isMoney(amount)) return "The invoice total is too large.";
  return {
    description,
    due_date: input.dueDate,
    line_items: lines,
    amount,
    job_order_id: input.jobOrderId || null,
    placement_id: input.placementId || null,
  };
}

/** Staff create a draft invoice. Timesheet invoices come from `billTimesheets`. */
export async function createInvoice(input: InvoiceInput & { clientId: string; invoiceType?: string }): Promise<ActionResult<{ invoiceId: string; invoiceNumber: string }>> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  const parsed = parseInvoice(input);
  if (typeof parsed === "string") return fail(parsed);
  if (!isId(input.clientId)) return fail("Pick an employer.");
  const invoiceType = input.invoiceType ?? "other";
  if (!oneOf(INVOICE_TYPES, invoiceType)) return fail("Pick placement fee or other.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .insert({ ...parsed, client_id: input.clientId, invoice_type: invoiceType, invoice_number: "", status: "draft", created_by: who.user.id })
    .select("id, invoice_number")
    .single();
  if (error || !data) return dbError(error, "Could not create the invoice.");
  refresh();
  return { ok: true, data: { invoiceId: data.id, invoiceNumber: data.invoice_number } };
}

/** Edits a draft invoice. Timesheet invoices only take a new description and due date. */
export async function updateInvoice(invoiceId: string, input: InvoiceInput): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(invoiceId)) return fail("Invoice not found.");
  const supabase = await createClient();
  const { data: current, error: readError } = await supabase.from("invoices").select("status, invoice_type").eq("id", invoiceId).maybeSingle();
  if (readError) return dbError(readError);
  if (!current) return fail("Invoice not found.");
  if (current.status !== "draft") return fail("Only draft invoices can be edited.");

  let patch;
  if (current.invoice_type === "timesheet") {
    const description = text(input?.description, 500);
    if (!description) return fail("Describe the invoice.");
    if (!isDate(input.dueDate)) return fail("Pick a due date.");
    patch = { description, due_date: input.dueDate };
  } else {
    const parsed = parseInvoice(input);
    if (typeof parsed === "string") return fail(parsed);
    patch = parsed;
  }
  const { data, error } = await supabase.from("invoices").update(patch).eq("id", invoiceId).eq("status", "draft").select("id");
  if (error) return dbError(error, "Could not save the invoice.");
  if (!data?.length) return fail("Only draft invoices can be edited.");
  refresh();
  return { ok: true };
}

/** Changes the due date of a sent or overdue invoice. */
export async function setInvoiceDueDate(invoiceId: string, dueDate: string): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(invoiceId)) return fail("Invoice not found.");
  if (!isDate(dueDate)) return fail("Pick a due date.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .update({ due_date: dueDate })
    .eq("id", invoiceId)
    .in("status", ["draft", "sent", "overdue"])
    .select("id");
  if (error) return dbError(error, "Could not change the due date.");
  if (!data?.length) return fail("This invoice can no longer be changed.");
  refresh();
  return { ok: true };
}

const INVOICE_MOVES = {
  overdue: ["sent"],
  sent: ["overdue"],
  paid: ["sent", "overdue"],
  cancelled: ["draft", "sent", "overdue"],
} as const;
export type InvoiceMove = keyof typeof INVOICE_MOVES;

/**
 * Moves an invoice on. `paid` is admin-only and records a payment received outside the app.
 * `sent` here clears an overdue flag; use `sendInvoice` for drafts.
 */
export async function setInvoiceStatus(invoiceId: string, status: string): Promise<ActionResult> {
  const who = await actor(status === "paid" ? ["admin"] : STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(invoiceId)) return fail("Invoice not found.");
  if (!oneOf(Object.keys(INVOICE_MOVES) as InvoiceMove[], status)) return fail("Pick an invoice status.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .update(status === "paid" ? { status, paid_at: new Date().toISOString() } : { status })
    .eq("id", invoiceId)
    .in("status", [...INVOICE_MOVES[status]])
    .select("id");
  if (error) return dbError(error, "Could not update the invoice.");
  if (!data?.length) return fail(`This invoice can't be marked ${status}.`);
  refresh();
  return { ok: true };
}

/** Admin deletes a draft or cancelled invoice. */
export async function deleteInvoice(invoiceId: string): Promise<ActionResult> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(invoiceId)) return fail("Invoice not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("invoices").delete().eq("id", invoiceId).in("status", ["draft", "cancelled"]).select("id");
  if (error) return dbError(error, "Could not delete the invoice.");
  if (!data?.length) return fail("Only draft or cancelled invoices can be deleted.");
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Hires and placements
// ---------------------------------------------------------------------------

export type HireInput = {
  applicationId: string;
  hireDate: string;
  startDate?: string | null;
  payRate?: number | null;
  payPeriod?: string | null;
  feeAmount?: number | null;
  billRate?: number | null;
  note?: string | null;
};

/** Admin marks a candidate hired from the pipeline. */
export async function hireCandidate(input: HireInput): Promise<ActionResult<{ placementId: string }>> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !isId(input.applicationId)) return fail("Application not found.");
  if (!isDate(input.hireDate)) return fail("Pick a hire date.");
  if (input.startDate && !isDate(input.startDate)) return fail("Pick a start date.");
  if (input.startDate && input.startDate < input.hireDate) return fail("The start date can't be before the hire date.");
  if (input.payPeriod && !oneOf(PAY_PERIODS, input.payPeriod)) return fail("Pick hour, week, month or year.");
  for (const value of [input.payRate, input.feeAmount, input.billRate]) {
    if (value != null && !isMoney(value)) return fail("Amounts must be positive numbers.");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("admin_mark_as_hired", {
    p_application_id: input.applicationId,
    p_hire_date: input.hireDate,
    p_start_date: input.startDate || undefined,
    p_pay_rate: input.payRate ?? undefined,
    p_pay_period: input.payPeriod || undefined,
    p_fee_amount: input.feeAmount ?? undefined,
    p_bill_rate: input.billRate ?? undefined,
    p_note: text(input.note, 2000) ?? undefined,
  });
  if (error || !data) return dbError(error, "Could not record the hire.");
  refresh();
  return { ok: true, data: { placementId: data } };
}

export async function changePlacementStatus(
  placementId: string,
  input: { status: string; statusDate?: string | null; note?: string | null },
): Promise<ActionResult> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(placementId)) return fail("Placement not found.");
  if (!isObject(input) || !oneOf(PLACEMENT_STATUSES, input.status)) return fail("Pick a placement status.");
  if (input.statusDate && !isDate(input.statusDate)) return fail("Pick a date.");
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("admin_set_placement_status", {
    p_placement_id: placementId,
    p_status: input.status,
    p_status_date: input.statusDate || undefined,
    p_note: text(input.note, 2000) ?? undefined,
  });
  if (error) return dbError(error, "Could not change the placement.");
  refresh();
  return { ok: true };
}

/** Admin sets or corrects a placement's rates, for example a missing bill rate before billing. */
export async function setPlacementRates(
  placementId: string,
  input: { billRate?: number | null; payRate?: number | null; payPeriod?: string | null },
): Promise<ActionResult> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(placementId)) return fail("Placement not found.");
  if (!isObject(input)) return fail("Enter a rate to change.");
  const billRate = input.billRate ?? undefined;
  const payRate = input.payRate ?? undefined;
  const payPeriod = input.payPeriod || undefined;
  if (billRate === undefined && payRate === undefined && payPeriod === undefined) return fail("Enter a rate to change.");
  if ((billRate !== undefined && !isMoney(billRate)) || (payRate !== undefined && !isMoney(payRate))) return fail("Rates must be positive numbers.");
  if (payPeriod !== undefined && !oneOf(PAY_PERIODS, payPeriod)) return fail("Pick hour, week, month or year.");
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("admin_set_placement_rates", {
    p_placement_id: placementId,
    p_bill_rate: billRate,
    p_pay_rate: payRate,
    p_pay_period: payPeriod,
  });
  if (error) return dbError(error, "Could not save the rates.");
  refresh();
  return { ok: true };
}
