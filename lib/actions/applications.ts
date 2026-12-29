"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isId, isNumberIn, isObject, oneOf, text, timestamp as parseWhen, webUrl as cleanUrl } from "@/lib/actions/validate";
import { getJobsProvider } from "@/lib/jobs";
import { createClient } from "@/lib/supabase/server";

const APPLICATION_STATUSES = ["applied", "reviewing", "interview", "offer", "hired", "declined", "withdrawn"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
const INTERVIEW_OUTCOMES = ["completed", "no_show", "cancelled"] as const;
type InterviewOutcome = (typeof INTERVIEW_OUTCOMES)[number];

function isApplicationStatus(value: string): value is ApplicationStatus {
  return (APPLICATION_STATUSES as readonly string[]).includes(value);
}

function isInterviewOutcome(value: string): value is InterviewOutcome {
  return (INTERVIEW_OUTCOMES as readonly string[]).includes(value);
}

function refreshTracker() {
  revalidatePath("/app", "layout");
}

function refreshBackOffice() {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
}

// ---------------------------------------------------------------------------
// Seeker: tracker
// ---------------------------------------------------------------------------

export type NewApplication = {
  jobTitle: string;
  company: string;
  url?: string | null;
  location?: string | null;
  description?: string | null;
  status?: string;
  notes?: string | null;
};

/** Seeker adds an outside job to their tracker (typed in, or from a pasted link). */
export async function addApplication(input: NewApplication): Promise<ActionResult<{ applicationId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Add the job title and company.");
  const jobTitle = text(input.jobTitle, 200);
  const company = text(input.company, 200);
  if (!jobTitle || !company) return fail("Add the job title and company.");
  const url = cleanUrl(input.url);
  if (url === "invalid") return fail("Paste a full link that starts with https://.");
  const status = input.status ?? "applied";
  if (!isApplicationStatus(status) || status === "withdrawn") return fail("Pick a valid stage.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .insert({
      seeker_id: who.user.id,
      job_title: jobTitle,
      company,
      status,
      source: url ? "link" : "manual",
      job_url: url,
      location: text(input.location, 200),
      job_description: text(input.description, 20000),
      notes: text(input.notes, 10000),
    })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not add the job.");
  refreshTracker();
  return { ok: true, data: { applicationId: data.id } };
}

/**
 * Seeker pastes a job link. If the jobs provider can read the posting it is added straight
 * away; otherwise the caller gets `needsDetails` and asks for the title and company.
 */
export async function addApplicationFromLink(
  link: string,
): Promise<ActionResult<{ applicationId: string } | { needsDetails: true; url: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  const url = cleanUrl(link);
  if (!url || url === "invalid") return fail("Paste a full link that starts with https://.");
  let job = null;
  try {
    job = await getJobsProvider().fromUrl(url);
  } catch {
    job = null;
  }
  if (!job) return { ok: true, data: { needsDetails: true, url } };
  const added = await addApplication({
    jobTitle: job.title,
    company: job.company,
    url,
    location: job.location,
    description: job.description,
  });
  if (!added.ok) return added;
  return { ok: true, data: { applicationId: added.data.applicationId } };
}

/** Seeker moves an application on their board. Agosto applications can only be withdrawn. */
export async function moveMyApplication(applicationId: string, status: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  if (!isApplicationStatus(status)) return fail("Pick a valid stage.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("applications").update({ status }).eq("id", applicationId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Application not found.");
  refreshTracker();
  return { ok: true };
}

export async function withdrawApplication(applicationId: string): Promise<ActionResult> {
  return moveMyApplication(applicationId, "withdrawn");
}

export async function updateApplicationNotes(applicationId: string, notes: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .update({ notes: text(notes, 10000) })
    .eq("id", applicationId)
    .select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Application not found.");
  refreshTracker();
  return { ok: true };
}

/** Seeker edits an outside application's details. */
export async function updateMyApplication(
  applicationId: string,
  input: Partial<Pick<NewApplication, "jobTitle" | "company" | "url" | "location" | "description">>,
): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  if (!isObject(input)) return fail("Nothing to update.");
  const patch: { job_title?: string; company?: string; job_url?: string | null; location?: string | null; job_description?: string | null } = {};
  if (input.jobTitle !== undefined) {
    const v = text(input.jobTitle, 200);
    if (!v) return fail("Add the job title.");
    patch.job_title = v;
  }
  if (input.company !== undefined) {
    const v = text(input.company, 200);
    if (!v) return fail("Add the company.");
    patch.company = v;
  }
  if (input.url !== undefined) {
    const url = cleanUrl(input.url);
    if (url === "invalid") return fail("Paste a full link that starts with https://.");
    patch.job_url = url;
  }
  if (input.location !== undefined) patch.location = text(input.location, 200);
  if (input.description !== undefined) patch.job_description = text(input.description, 20000);
  if (!Object.keys(patch).length) return fail("Nothing to update.");

  const supabase = await createClient();
  const { data, error } = await supabase.from("applications").update(patch).eq("id", applicationId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Application not found.");
  refreshTracker();
  return { ok: true };
}

/** Seekers can delete outside applications only (Agosto ones are withdrawn instead). */
export async function deleteMyApplication(applicationId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("applications").delete().eq("id", applicationId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Only jobs you added yourself can be deleted. Withdraw Agosto applications instead.");
  refreshTracker();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Seeker: follow-up reminders
// ---------------------------------------------------------------------------

export async function addReminder(applicationId: string, remindAt: string, note?: string): Promise<ActionResult<{ reminderId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  const when = parseWhen(remindAt);
  if (!when) return fail("Pick a date for the reminder.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("application_reminders")
    .insert({ application_id: applicationId, seeker_id: who.user.id, remind_at: when, note: text(note, 500) })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not add the reminder.");
  refreshTracker();
  return { ok: true, data: { reminderId: data.id } };
}

export async function updateReminder(
  reminderId: string,
  input: { remindAt?: string; note?: string | null; status?: "pending" | "done" | "dismissed" },
): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(reminderId)) return fail("Reminder not found.");
  if (!isObject(input)) return fail("Nothing to update.");
  const patch: { remind_at?: string; note?: string | null; status?: "pending" | "done" | "dismissed" } = {};
  if (input.remindAt !== undefined) {
    const when = parseWhen(input.remindAt);
    if (!when) return fail("Pick a date for the reminder.");
    patch.remind_at = when;
  }
  if (input.note !== undefined) patch.note = text(input.note, 500);
  if (input.status !== undefined) {
    if (!oneOf(["pending", "done", "dismissed"] as const, input.status)) return fail("Pick a reminder status.");
    patch.status = input.status;
  }
  if (!Object.keys(patch).length) return fail("Nothing to update.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("application_reminders").update(patch).eq("id", reminderId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Reminder not found.");
  refreshTracker();
  return { ok: true };
}

export async function deleteReminder(reminderId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(reminderId)) return fail("Reminder not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("application_reminders").delete().eq("id", reminderId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Reminder not found.");
  refreshTracker();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

/** Staff moves an application. Hiring into an Agosto job order goes through Mark as hired. */
export async function setApplicationStatus(applicationId: string, status: string): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  if (!isApplicationStatus(status)) return fail("Pick a valid status.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("applications").update({ status }).eq("id", applicationId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Application not found.");
  refreshBackOffice();
  return { ok: true };
}

/** Staff-only note on an application (never shown to the seeker or employer). */
export async function saveStaffNote(applicationId: string, notes: string): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(applicationId)) return fail("Application not found.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("application_staff_notes")
    .upsert({ application_id: applicationId, notes: text(notes, 10000) ?? "", updated_by: who.user.id }, { onConflict: "application_id" });
  if (error) return dbError(error);
  refreshBackOffice();
  return { ok: true };
}

export async function rescheduleInterview(
  interviewId: string,
  input: { scheduledAt: string; durationMinutes?: number; link?: string | null },
): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(interviewId)) return fail("Interview not found.");
  const when = isObject(input) ? parseWhen(input.scheduledAt) : null;
  if (!when) return fail("Pick a time.");
  const patch: { scheduled_at: string; status: "scheduled"; duration_minutes?: number; location_or_link?: string | null } = {
    scheduled_at: when,
    status: "scheduled",
  };
  if (input.durationMinutes !== undefined) {
    if (!isNumberIn(input.durationMinutes, 1, 480)) return fail("Pick a length up to 8 hours.");
    patch.duration_minutes = Math.round(input.durationMinutes);
  }
  if (input.link !== undefined) patch.location_or_link = text(input.link, 500);
  const supabase = await createClient();
  const { data, error } = await supabase.from("interviews").update(patch).eq("id", interviewId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Interview not found.");
  refreshBackOffice();
  return { ok: true };
}

/** Staff records how an interview went, or cancels it. */
export async function setInterviewOutcome(interviewId: string, outcome: string): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(interviewId)) return fail("Interview not found.");
  if (!isInterviewOutcome(outcome)) return fail("Pick completed, no-show or cancelled.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("interviews").update({ status: outcome }).eq("id", interviewId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Interview not found.");
  refreshBackOffice();
  return { ok: true };
}
