"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { parseJobOrder, type JobOrderInput } from "@/lib/actions/job-order-input";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import {
  INTERVIEW_FORMATS,
  OPEN_JOB_ORDER_STATUSES,
  isDate,
  isId,
  isNumberIn,
  isObject,
  isOptionalId,
  oneOf,
  text,
  timestamp,
  webUrl,
} from "@/lib/actions/validate";
import { generateMatchesForJobOrder } from "@/lib/matching/generate";
import { createClient } from "@/lib/supabase/server";
import type { TablesUpdate } from "@/lib/supabase/database.types";

const STAFF = ["staff", "admin"] as const;
const TASK_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
const OPEN = [...OPEN_JOB_ORDER_STATUSES];

function refresh() {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
}

function idOrNull(value: string | null | undefined): string | null {
  return value || null;
}

// ---------------------------------------------------------------------------
// Job orders (FE-050)
// ---------------------------------------------------------------------------

/** Staff open a job order for an employer. The recruiter defaults to the employer's recruiter. */
export async function createStaffJobOrder(
  input: JobOrderInput & { clientId: string; assignedStaffId?: string | null; status?: "received" | "sourcing" },
): Promise<ActionResult<{ jobOrderId: string; matches: number }>> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  const parsed = parseJobOrder(input);
  if (typeof parsed === "string") return fail(parsed);
  if (!isId(input.clientId)) return fail("Pick an employer.");
  if (!isOptionalId(input.assignedStaffId)) return fail("Pick a recruiter.");
  const status = input.status ?? "received";
  if (status !== "received" && status !== "sourcing") return fail("New job orders start as received or sourcing.");

  const supabase = await createClient();
  const [{ data: owner }, { data: client }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", input.clientId).maybeSingle(),
    supabase.from("client_profiles").select("assigned_staff_id").eq("id", input.clientId).maybeSingle(),
  ]);
  if (owner?.role !== "client") return fail("Pick an employer.");

  const { data, error } = await supabase
    .from("job_orders")
    .insert({
      ...parsed,
      client_id: input.clientId,
      status,
      assigned_staff_id: input.assignedStaffId === undefined ? (client?.assigned_staff_id ?? null) : idOrNull(input.assignedStaffId),
    })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not create the job order.");

  let matches = 0;
  if (status === "sourcing") {
    try {
      matches = await generateMatchesForJobOrder(data.id);
    } catch {
      matches = 0;
    }
  }
  refresh();
  return { ok: true, data: { jobOrderId: data.id, matches } };
}

/** Staff edit any job order. Re-run `matchJobOrder` after changing skills on a listed one. */
export async function updateStaffJobOrder(jobOrderId: string, input: JobOrderInput): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(jobOrderId)) return fail("Job order not found.");
  const parsed = parseJobOrder(input);
  if (typeof parsed === "string") return fail(parsed);
  const supabase = await createClient();
  const { data: current, error: readError } = await supabase.from("job_orders").select("openings_filled").eq("id", jobOrderId).maybeSingle();
  if (readError) return dbError(readError);
  if (!current) return fail("Job order not found.");
  if (parsed.openings < current.openings_filled) return fail(`${current.openings_filled} openings are already filled.`);
  const { data, error } = await supabase.from("job_orders").update(parsed).eq("id", jobOrderId).select("id");
  if (error) return dbError(error, "Could not save the job order.");
  if (!data?.length) return fail("Job order not found.");
  refresh();
  return { ok: true };
}

export async function assignJobOrder(jobOrderId: string, staffId: string | null): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(jobOrderId)) return fail("Job order not found.");
  if (!isOptionalId(staffId)) return fail("Pick a recruiter.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("job_orders").update({ assigned_staff_id: idOrNull(staffId) }).eq("id", jobOrderId).select("id");
  if (error) return dbError(error, "Could not assign the recruiter.");
  if (!data?.length) return fail("Job order not found.");
  refresh();
  return { ok: true };
}

/** Staff cancel an open job order and record why. */
export async function cancelStaffJobOrder(jobOrderId: string, reason: string): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(jobOrderId)) return fail("Job order not found.");
  const why = text(reason, 1000);
  if (!why) return fail("Add a reason for cancelling.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_orders")
    .update({ status: "cancelled", cancelled_reason: why })
    .eq("id", jobOrderId)
    .in("status", OPEN)
    .select("id");
  if (error) return dbError(error, "Could not cancel the job order.");
  if (!data?.length) return fail("Only open job orders can be cancelled.");
  refresh();
  return { ok: true };
}

/** Assigns the recruiter who looks after an employer (or clears it with null). */
export async function assignClientRecruiter(clientId: string, staffId: string | null): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(clientId)) return fail("Employer not found.");
  if (!isOptionalId(staffId)) return fail("Pick a recruiter.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("client_profiles").update({ assigned_staff_id: idOrNull(staffId) }).eq("id", clientId).select("id");
  if (error) return dbError(error, "Could not assign the recruiter.");
  if (!data?.length) return fail("Employer not found.");
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Pipeline and reviews (FE-051)
// ---------------------------------------------------------------------------

/** Staff put a seeker into a job order's pipeline. */
export async function addCandidateToJobOrder(jobOrderId: string, seekerId: string): Promise<ActionResult<{ applicationId: string }>> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(jobOrderId)) return fail("Job order not found.");
  if (!isId(seekerId)) return fail("Pick a candidate.");
  const supabase = await createClient();
  const [job, seeker, match] = await Promise.all([
    supabase.from("job_orders").select("id, title, client_id, location, description, status").eq("id", jobOrderId).maybeSingle(),
    supabase.from("profiles").select("role").eq("id", seekerId).maybeSingle(),
    supabase.from("job_matches").select("id").eq("job_order_id", jobOrderId).eq("seeker_id", seekerId).maybeSingle(),
  ]);
  const readError = job.error ?? seeker.error ?? match.error;
  if (readError) return dbError(readError);
  if (!job.data) return fail("Job order not found.");
  if (!oneOf(OPEN_JOB_ORDER_STATUSES, job.data.status)) return fail("This job order is closed.");
  if (seeker.data?.role !== "seeker") return fail("Pick a candidate.");

  const { data: client } = await supabase.from("client_profiles").select("company_name").eq("id", job.data.client_id).maybeSingle();
  const { data, error } = await supabase
    .from("applications")
    .insert({
      seeker_id: seekerId,
      job_order_id: jobOrderId,
      job_match_id: match.data?.id ?? null,
      job_title: job.data.title,
      company: client?.company_name?.trim() || "Agosto client",
      location: job.data.location,
      job_description: job.data.description,
      source: "agosto",
      status: "reviewing",
    })
    .select("id")
    .single();
  if (error?.code === "23505") return fail("This candidate is already in the pipeline.");
  if (error || !data) return dbError(error, "Could not add the candidate.");
  refresh();
  return { ok: true, data: { applicationId: data.id } };
}

/** Sends a candidate to the employer's anonymous review queue. Also resubmits a withdrawn review. */
export async function submitCandidate(applicationId: string, recruiterNote?: string | null): Promise<ActionResult<{ reviewId: string }>> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("staff_submit_candidate", {
    p_application_id: applicationId,
    p_recruiter_note: text(recruiterNote, 2000) ?? undefined,
  });
  if (error || !data) return dbError(error, "Could not submit the candidate.");
  refresh();
  return { ok: true, data: { reviewId: data } };
}

/** Edits the note the employer sees while the review is still pending. */
export async function updateRecruiterNote(reviewId: string, note: string | null): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(reviewId)) return fail("Review not found.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("candidate_reviews")
    .update({ recruiter_note: text(note, 2000) })
    .eq("id", reviewId)
    .eq("decision", "pending")
    .select("id");
  if (error) return dbError(error, "Could not save the note.");
  if (!data?.length) return fail("Only pending reviews can be edited.");
  refresh();
  return { ok: true };
}

/** Takes a pending candidate out of the employer's queue. */
export async function withdrawReview(reviewId: string): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(reviewId)) return fail("Review not found.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("candidate_reviews")
    .update({ decision: "withdrawn" })
    .eq("id", reviewId)
    .eq("decision", "pending")
    .select("id");
  if (error) return dbError(error, "Could not withdraw the review.");
  if (!data?.length) return fail("Only pending reviews can be withdrawn.");
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Interviews (FE-052)
// ---------------------------------------------------------------------------

export type InterviewInput = {
  scheduledAt: string;
  durationMinutes: number;
  format: string;
  /** Video link or address. The employer sees this. */
  locationOrLink?: string | null;
  /** The candidate sees these notes. */
  notes?: string | null;
};

function parseInterview(input: InterviewInput): Required<Pick<TablesUpdate<"interviews">, "scheduled_at" | "duration_minutes" | "format" | "location_or_link" | "notes">> | string {
  if (!isObject(input)) return "Fill in the interview.";
  const when = timestamp(input.scheduledAt);
  if (!when) return "Pick a time.";
  if (!isNumberIn(input.durationMinutes, 1, 480)) return "Pick a length up to 8 hours.";
  if (!oneOf(INTERVIEW_FORMATS, input.format)) return "Pick phone, video or onsite.";
  let place = text(input.locationOrLink, 500);
  if (place && input.format === "video") {
    const url = webUrl(place, 500);
    if (!url || url === "invalid") return "A video interview link must start with https://.";
    place = url;
  }
  return {
    scheduled_at: when,
    duration_minutes: Math.round(input.durationMinutes),
    format: input.format,
    location_or_link: place,
    notes: text(input.notes, 5000),
  };
}

export async function scheduleStaffInterview(applicationId: string, input: InterviewInput): Promise<ActionResult<{ interviewId: string }>> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  const parsed = parseInterview(input);
  if (typeof parsed === "string") return fail(parsed);
  const supabase = await createClient();
  const { data: app, error: readError } = await supabase.from("applications").select("id, seeker_id").eq("id", applicationId).maybeSingle();
  if (readError) return dbError(readError);
  if (!app) return fail("Application not found.");
  const { data, error } = await supabase
    .from("interviews")
    .insert({ ...parsed, application_id: app.id, seeker_id: app.seeker_id, created_by: who.user.id })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not schedule the interview.");
  refresh();
  return { ok: true, data: { interviewId: data.id } };
}

/** Edits time, length, format, place and notes of an interview. Rescheduling a closed one reopens it. */
export async function updateInterview(interviewId: string, input: InterviewInput): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(interviewId)) return fail("Interview not found.");
  const parsed = parseInterview(input);
  if (typeof parsed === "string") return fail(parsed);
  const patch: TablesUpdate<"interviews"> = { ...parsed, status: "scheduled" };
  if (input.notes === undefined) delete patch.notes;
  const supabase = await createClient();
  const { data, error } = await supabase.from("interviews").update(patch).eq("id", interviewId).select("id");
  if (error) return dbError(error, "Could not update the interview.");
  if (!data?.length) return fail("Interview not found.");
  refresh();
  return { ok: true };
}

/** Updates the notes on any interview, including after it happened. */
export async function saveInterviewNotes(interviewId: string, notes: string | null): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(interviewId)) return fail("Interview not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("interviews").update({ notes: text(notes, 5000) }).eq("id", interviewId).select("id");
  if (error) return dbError(error, "Could not save the notes.");
  if (!data?.length) return fail("Interview not found.");
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Inbox (FE-053)
// ---------------------------------------------------------------------------

/** Opens the conversation with a seeker or employer, and sends a first message when given. */
export async function startConversation(ownerId: string, body?: string | null): Promise<ActionResult<{ threadId: string }>> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(ownerId)) return fail("Pick a seeker or employer.");
  if (typeof body === "string" && body.trim().length > 5000) return fail("Messages can be up to 5,000 characters.");
  const message = text(body, 5000);
  const supabase = await createClient();
  const { data: threadId, error } = await supabase.schema("api").rpc("staff_ensure_thread", { p_owner_id: ownerId });
  if (error || !threadId) return dbError(error, "Could not open the conversation.");
  if (message) {
    const { error: sendError } = await supabase.from("messages").insert({ thread_id: threadId, sender_id: who.user.id, body: message });
    if (sendError) return dbError(sendError, "Could not send the message.");
  }
  refresh();
  return { ok: true, data: { threadId } };
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export type TaskPatch = {
  title?: string;
  description?: string | null;
  assignedTo?: string | null;
  relatedSeekerId?: string | null;
  relatedClientId?: string | null;
  relatedJobOrderId?: string | null;
  priority?: string;
  dueDate?: string | null;
};

export async function updateTask(taskId: string, input: TaskPatch): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(taskId)) return fail("Task not found.");
  if (!isObject(input)) return fail("Nothing to update.");
  const patch: TablesUpdate<"tasks"> = {};
  if (input.title !== undefined) {
    const title = text(input.title, 200);
    if (!title) return fail("Add a task title.");
    patch.title = title;
  }
  if (input.description !== undefined) patch.description = text(input.description, 4000);
  const links = [
    ["assignedTo", "assigned_to"],
    ["relatedSeekerId", "related_seeker_id"],
    ["relatedClientId", "related_client_id"],
    ["relatedJobOrderId", "related_job_order_id"],
  ] as const;
  for (const [key, column] of links) {
    const value = input[key];
    if (value === undefined) continue;
    if (!isOptionalId(value)) return fail("One of the linked records is not valid.");
    patch[column] = idOrNull(value);
  }
  if (input.priority !== undefined) {
    if (!oneOf(TASK_PRIORITIES, input.priority)) return fail("Pick a priority.");
    patch.priority = input.priority;
  }
  if (input.dueDate !== undefined) {
    if (input.dueDate && !isDate(input.dueDate)) return fail("Pick a due date.");
    patch.due_date = input.dueDate || null;
  }
  if (!Object.keys(patch).length) return fail("Nothing to update.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update(patch).eq("id", taskId).select("id");
  if (error) return dbError(error, "Could not save the task.");
  if (!data?.length) return fail("Task not found.");
  refresh();
  return { ok: true };
}

export async function deleteTask(taskId: string): Promise<ActionResult> {
  const who = await actor(STAFF);
  if ("error" in who) return fail(who.error);
  if (!isId(taskId)) return fail("Task not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").delete().eq("id", taskId).select("id");
  if (error) return dbError(error, "Could not delete the task.");
  if (!data?.length) return fail("Task not found.");
  refresh();
  return { ok: true };
}
