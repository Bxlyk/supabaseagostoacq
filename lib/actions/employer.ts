"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";

const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Temp", "Temp-to-hire"] as const;
const PAY_PERIODS = ["hour", "week", "month", "year"] as const;
const URGENCIES = ["low", "normal", "urgent"] as const;
type JobType = (typeof JOB_TYPES)[number];
type PayPeriod = (typeof PAY_PERIODS)[number];
type Urgency = (typeof URGENCIES)[number];

function oneOf<T extends string>(list: readonly T[], value: string | null | undefined): value is T {
  return value != null && (list as readonly string[]).includes(value);
}

function refreshEmployer() {
  revalidatePath("/employer", "layout");
}

function refreshBackOffice() {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
}

export type JobOrderInput = {
  title: string;
  jobType: string;
  openings: number;
  payMin?: number | null;
  payMax?: number | null;
  payPeriod?: string | null;
  startDate?: string | null;
  location?: string | null;
  requirements?: string | null;
  description?: string | null;
  requiredSkills?: string[];
  urgency?: string | null;
};

type JobOrderColumns = {
  title: string;
  job_type: JobType;
  openings: number;
  pay_min: number | null;
  pay_max: number | null;
  pay_period: PayPeriod | null;
  start_date: string | null;
  location: string | null;
  requirements: string | null;
  description: string | null;
  required_skills: string[];
  urgency: Urgency;
};

function parseJobOrder(input: JobOrderInput): JobOrderColumns | string {
  const title = input.title.trim().slice(0, 200);
  if (title.length < 2) return "Add a job title.";
  if (!oneOf(JOB_TYPES, input.jobType)) return "Pick a job type.";
  const openings = Math.round(input.openings);
  if (!(openings >= 1 && openings <= 500)) return "Openings must be between 1 and 500.";
  const payMin = input.payMin ?? null;
  const payMax = input.payMax ?? null;
  if ((payMin != null && !(payMin >= 0)) || (payMax != null && !(payMax >= 0))) return "Pay must be a positive number.";
  if (payMin != null && payMax != null && payMin > payMax) return "Minimum pay can't be more than maximum pay.";
  const payPeriod = input.payPeriod ?? null;
  if (payPeriod != null && !oneOf(PAY_PERIODS, payPeriod)) return "Pick hour, week, month or year.";
  if ((payMin != null || payMax != null) && payPeriod == null) return "Pick a pay period.";
  const startDate = input.startDate?.trim() || null;
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return "Pick a start date.";
  const urgency = input.urgency ?? "normal";
  if (!oneOf(URGENCIES, urgency)) return "Pick an urgency.";
  const skills = [...new Set((input.requiredSkills ?? []).map((s) => s.trim().slice(0, 60)).filter(Boolean))];
  if (skills.length > 40) return "Up to 40 skills.";
  return {
    title,
    job_type: input.jobType,
    openings,
    pay_min: payMin,
    pay_max: payMax,
    pay_period: payPeriod,
    start_date: startDate,
    location: input.location?.trim().slice(0, 200) || null,
    requirements: input.requirements?.trim().slice(0, 20000) || null,
    description: input.description?.trim().slice(0, 20000) || null,
    required_skills: skills,
    urgency,
  };
}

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
  const supabase = await createClient();
  const { error } = await supabase
    .schema("api")
    .rpc("employer_cancel_job_order", { p_job_order_id: jobOrderId, p_reason: reason?.trim().slice(0, 1000) || undefined });
  if (error) return dbError(error);
  refreshEmployer();
  return { ok: true };
}

/** Employer yes / no on a candidate (E4), with an optional note back to Bria. */
export async function reviewCandidate(reviewId: string, decision: string, note?: string): Promise<ActionResult> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (decision !== "yes" && decision !== "no") return fail("Choose yes or no.");
  const supabase = await createClient();
  const { error } = await supabase
    .schema("api")
    .rpc("employer_submit_review", { p_review_id: reviewId, p_decision: decision, p_note: note?.trim().slice(0, 2000) || undefined });
  if (error) return dbError(error);
  refreshEmployer();
  return { ok: true };
}

export async function reviewTimesheet(timesheetId: string, decision: string, note?: string): Promise<ActionResult> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (decision !== "approve" && decision !== "reject") return fail("Choose approve or reject.");
  const supabase = await createClient();
  const { error } = await supabase
    .schema("api")
    .rpc("employer_review_timesheet", { p_timesheet_id: timesheetId, p_decision: decision, p_note: note?.trim().slice(0, 1000) || undefined });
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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.weekStart) || new Date(`${input.weekStart}T12:00:00Z`).getUTCDay() !== 1) {
    return fail("Weeks start on a Monday.");
  }
  if (!(input.hours >= 0 && input.hours <= 168)) return fail("Hours must be between 0 and 168.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("timesheets")
    .upsert(
      {
        placement_id: input.placementId,
        week_start: input.weekStart,
        hours: Math.round(input.hours * 100) / 100,
        notes: input.notes?.trim().slice(0, 2000) || null,
        status: input.submit ? "submitted" : "draft",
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
  const supabase = await createClient();
  const { data, error } = await supabase.from("invoices").update({ status: "sent" }).eq("id", invoiceId).eq("status", "draft").select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Only draft invoices can be sent.");
  refreshBackOffice();
  return { ok: true };
}
