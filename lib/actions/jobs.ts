"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isDate, isId, isMoney, isObject, text, webUrl } from "@/lib/actions/validate";
import type { JobMatch } from "@/lib/ai/types";
import { getJobsProvider, type OutsideJob } from "@/lib/jobs";
import { generateMatchesForJobOrder, generateMatchesForSeeker, saveOutsideMatch, scoreOutsideJobs } from "@/lib/matching/generate";
import { createClient } from "@/lib/supabase/server";
import { consumeAiUsage } from "@/lib/usage";

const JOB_ORDER_STATUSES = ["received", "sourcing", "interviewing", "filled", "closed", "cancelled"] as const;
type JobOrderStatus = (typeof JOB_ORDER_STATUSES)[number];
const MAX_OUTSIDE_RESULTS = 25;

function isJobOrderStatus(value: string): value is JobOrderStatus {
  return (JOB_ORDER_STATUSES as readonly string[]).includes(value);
}

function refreshBoard() {
  revalidatePath("/app", "layout");
}

function failed(e: unknown, fallback: string) {
  return dbError(e && typeof e === "object" && "code" in e ? (e as { code?: string; message: string }) : null, fallback);
}

/** Seeker: re-score their board against every listed Agosto job order. */
export async function refreshMyMatches(): Promise<ActionResult<{ matches: number }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  const supabase = await createClient();
  const { data: seeker, error: readError } = await supabase
    .from("seeker_profiles")
    .select("onboarding_complete, desired_title, skills, resume_text")
    .eq("id", who.user.id)
    .maybeSingle();
  if (readError) return dbError(readError, "Could not refresh your matches.");
  if (!seeker) return fail("Profile not found.");
  if (!seeker.onboarding_complete) {
    let desiredTitle = seeker.desired_title?.trim() || null;
    if (!desiredTitle) {
      const { data: plan } = await supabase.from("search_plans").select("target_title").eq("seeker_id", who.user.id).maybeSingle();
      desiredTitle = plan?.target_title?.trim() || null;
    }
    if (!seeker.resume_text?.trim() && !seeker.skills?.length && !desiredTitle) {
      return fail("Add a resume, your skills or the role you want to get matches.");
    }
    const { error } = await supabase
      .from("seeker_profiles")
      .update({ onboarding_complete: true, desired_title: desiredTitle })
      .eq("id", who.user.id);
    if (error) return dbError(error, "Could not refresh your matches.");
  }
  const usage = await consumeAiUsage(who.user.id, "job_match");
  if (!usage.ok) return usage;
  try {
    const matches = await generateMatchesForSeeker(who.user.id);
    refreshBoard();
    return { ok: true, data: { matches } };
  } catch (e) {
    return failed(e, "Could not refresh your matches.");
  }
}

async function setMatchFlag(matchId: string, patch: { is_favorited: boolean } | { is_hidden: boolean }): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(matchId)) return fail("Job not found.");
  if (!Object.values(patch).every((v) => typeof v === "boolean")) return fail("That change is not valid.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("job_matches").update(patch).eq("id", matchId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Job not found.");
  refreshBoard();
  return { ok: true };
}

export async function favoriteMatch(matchId: string, favorited: boolean): Promise<ActionResult> {
  return setMatchFlag(matchId, { is_favorited: favorited });
}

export async function hideMatch(matchId: string, hidden: boolean): Promise<ActionResult> {
  return setMatchFlag(matchId, { is_hidden: hidden });
}

/** Seeker applies from the board; returns the application (the same one if they already applied). */
export async function applyToMatch(matchId: string, note?: string): Promise<ActionResult<{ applicationId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(matchId)) return fail("Job not found.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .schema("api")
    .rpc("seeker_apply_to_match", { p_match_id: matchId, p_note: text(note, 2000) ?? undefined });
  if (error || !data) return dbError(error, "Could not apply.");
  refreshBoard();
  return { ok: true, data: { applicationId: data } };
}

/** Seeker: search outside listings and see how they match, without saving anything. */
export async function searchOutsideJobs(input: {
  title: string;
  location?: string | null;
  remoteOnly?: boolean;
}): Promise<ActionResult<{ provider: string; results: Array<{ job: OutsideJob; match: JobMatch }> }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  const title = isObject(input) ? text(input.title, 120) : null;
  if (!title) return fail("Enter a job title to search.");
  const provider = getJobsProvider();
  try {
    const jobs = await provider.search({
      title,
      location: text(input.location, 120),
      remoteOnly: Boolean(input.remoteOnly),
      limit: MAX_OUTSIDE_RESULTS,
    });
    if (jobs.length) {
      const usage = await consumeAiUsage(who.user.id, "job_match");
      if (!usage.ok) return usage;
    }
    const results = await scoreOutsideJobs(who.user.id, jobs.slice(0, MAX_OUTSIDE_RESULTS));
    return { ok: true, data: { provider: provider.name, results } };
  } catch {
    return fail("Job search is unavailable right now.");
  }
}

/** Seeker: save an outside listing from search results to their board. */
export async function saveOutsideJob(job: OutsideJob): Promise<ActionResult<{ matchId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(job)) return fail("That listing is missing details.");
  const externalId = text(job.externalId, 200);
  const title = text(job.title, 200);
  const company = text(job.company, 200);
  if (!externalId || !title || !company) return fail("That listing is missing details.");
  const url = webUrl(job.url);
  const salaryMin = isMoney(job.salaryMin) ? job.salaryMin : null;
  const salaryMax = isMoney(job.salaryMax) && (salaryMin == null || job.salaryMax >= salaryMin) ? job.salaryMax : null;
  const posted = typeof job.postedDate === "string" ? job.postedDate.slice(0, 10) : null;
  try {
    const matchId = await saveOutsideMatch(who.user.id, {
      externalId,
      title,
      company,
      url: url === "invalid" ? null : url,
      location: text(job.location, 200),
      jobType: text(job.jobType, 60),
      description: text(job.description, 20000),
      salaryMin,
      salaryMax,
      postedDate: isDate(posted) ? posted : null,
    });
    refreshBoard();
    return { ok: true, data: { matchId } };
  } catch (e) {
    return failed(e, "Could not save this job.");
  }
}

/** Staff: change a job order's status. Opening it for sourcing scores every onboarded seeker against it. */
export async function setJobOrderStatus(jobOrderId: string, status: string): Promise<ActionResult<{ matches: number }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(jobOrderId)) return fail("Job order not found.");
  if (!isJobOrderStatus(status)) return fail("Pick a valid status.");
  const supabase = await createClient();
  const patch = status === "cancelled" ? { status } : { status, cancelled_reason: null };
  const { data, error } = await supabase.from("job_orders").update(patch).eq("id", jobOrderId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Job order not found.");
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");

  let matches = 0;
  if (status === "sourcing" || status === "interviewing") {
    try {
      matches = await generateMatchesForJobOrder(jobOrderId);
    } catch (e) {
      return failed(e, "Status saved, but matching seekers failed. Try re-running matching.");
    }
  }
  return { ok: true, data: { matches } };
}

/** Staff: re-run matching for a listed job order (for example after editing its skills). */
export async function matchJobOrder(jobOrderId: string): Promise<ActionResult<{ matches: number }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(jobOrderId)) return fail("Job order not found.");
  try {
    const matches = await generateMatchesForJobOrder(jobOrderId);
    revalidatePath("/staff", "layout");
    return { ok: true, data: { matches } };
  } catch (e) {
    return failed(e, "Could not match seekers to this job order.");
  }
}
