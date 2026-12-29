"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { parseJobOrder, type JobOrderInput as JobOrderFields } from "@/lib/actions/job-order-input";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isDate, isId, isNumberIn, isObject, text } from "@/lib/actions/validate";
import { createClient } from "@/lib/supabase/server";

function refreshEmployer() {
  revalidatePath("/employer", "layout");
}

function refreshBackOffice() {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
}

export type JobOrderInput = JobOrderFields;

/** Employer submits a job order (E3). It starts as Received and is assigned to their recruiter. */
export async function submitJobOrder(input: JobOrderInput): Promise<ActionResult<{ jobOrderId: string }>> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  const parsed = parseJobOrder(input);
  if (typeof parsed === "string") return fail(parsed);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_orders")
    .insert({ ...parsed, client_id: who.user.id })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not submit the job order.");
  refreshEmployer();
  return { ok: true, data: { jobOrderId: data.id } };
}

/** Employer edits a job order while it is still Received. */
export async function updateJobOrder(jobOrderId: string, input: JobOrderInput): Promise<ActionResult> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (!isId(jobOrderId)) return fail("Job order not found.");
  const parsed = parseJobOrder(input);
  if (typeof parsed === "string") return fail(parsed);
  const supabase = await createClient();
  const { data, error } = await supabase.from("job_orders").update(parsed).eq("id", jobOrderId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("This job order can no longer be edited. Message Bria to change it.");
  refreshEmployer();
  return { ok: true };
}

export async function cancelJobOrder(jobOrderId: string, reason?: string): Promise<ActionResult> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (!isId(jobOrderId)) return fail("Job order not found.");
  const supabase = await createClient();
  const { error } = await supabase
    .schema("api")
    .rpc("employer_cancel_job_order", { p_job_order_id: jobOrderId, p_reason: text(reason, 1000) ?? undefined });
  if (error) return dbError(error);
  refreshEmployer();
  return { ok: true };
}

/** Employer yes / no on a candidate (E4), with an optional note back to Bria. */
export async function reviewCandidate(reviewId: string, decision: string, note?: string): Promise<ActionResult> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (!isId(reviewId)) return fail("Candidate not found.");
  if (decision !== "yes" && decision !== "no") return fail("Choose yes or no.");
  const supabase = await createClient();
  const { error } = await supabase
    .schema("api")
    .rpc("employer_submit_review", { p_review_id: reviewId, p_decision: decision, p_note: text(note, 2000) ?? undefined });
  if (error) return dbError(error);
  refreshEmployer();
  return { ok: true };
}

export async function reviewTimesheet(timesheetId: string, decision: string, note?: string): Promise<ActionResult> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (!isId(timesheetId)) return fail("Timesheet not found.");
  if (decision !== "approve" && decision !== "reject") return fail("Choose approve or reject.");
  const supabase = await createClient();
  const { error } = await supabase
    .schema("api")
    .rpc("employer_review_timesheet", { p_timesheet_id: timesheetId, p_decision: decision, p_note: text(note, 1000) ?? undefined });
  if (error) return dbError(error);
  refreshEmployer();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Staff: timesheets and invoices
// ---------------------------------------------------------------------------

/** Staff enter (or correct) a week of hours; `submit` sends it to the employer for approval. */
export async function saveTimesheet(input: {
  placementId: string;
  weekStart: string;
  hours: number;
  notes?: string | null;
  submit: boolean;
}): Promise<ActionResult<{ timesheetId: string }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !isId(input.placementId)) return fail("Pick a placement.");
  if (!isDate(input.weekStart) || new Date(`${input.weekStart}T12:00:00Z`).getUTCDay() !== 1) {
    return fail("Weeks start on a Monday.");
  }
  if (!isNumberIn(input.hours, 0, 168)) return fail("Hours must be between 0 and 168.");
  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("timesheets")
    .select("status")
    .eq("placement_id", input.placementId)
    .eq("week_start", input.weekStart)
    .maybeSingle();
  if (readError) return dbError(readError, "Could not save the timesheet.");
  if (existing?.status === "approved") return fail("This week is approved. Reopen it before changing it.");
  if (existing?.status === "billed") return fail("This week has already been billed.");
  const { data, error } = await supabase
    .from("timesheets")
    .upsert(
      {
        placement_id: input.placementId,
        week_start: input.weekStart,
        hours: Math.round(input.hours * 100) / 100,
        ...(input.notes !== undefined && { notes: text(input.notes, 2000) }),
        status: input.submit === true ? "submitted" : "draft",
      },
      { onConflict: "placement_id,week_start" },
    )
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not save the timesheet.");
  refreshBackOffice();
  return { ok: true, data: { timesheetId: data.id } };
}

/** Staff bill every approved, unbilled week for a client into one draft invoice. */
export async function billTimesheets(input: { clientId: string; through?: string | null; dueDays?: number }): Promise<ActionResult<{ invoiceId: string }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !isId(input.clientId)) return fail("Pick an employer.");
  if (input.through && !isDate(input.through)) return fail("Pick a valid date.");
  if (input.dueDays !== undefined && (!Number.isInteger(input.dueDays) || !isNumberIn(input.dueDays, 0, 120))) return fail("Payment terms must be 0 to 120 days.");
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("staff_bill_timesheets", {
    p_client_id: input.clientId,
    p_through: input.through || undefined,
    p_due_days: input.dueDays ?? 14,
  });
  if (error || !data) return dbError(error, "Could not create the invoice.");
  refreshBackOffice();
  return { ok: true, data: { invoiceId: data } };
}

/** Staff send a draft invoice; the employer sees it and is notified. */
export async function sendInvoice(invoiceId: string): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(invoiceId)) return fail("Invoice not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("invoices").update({ status: "sent" }).eq("id", invoiceId).eq("status", "draft").select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Only draft invoices can be sent.");
  refreshBackOffice();
  return { ok: true };
}
