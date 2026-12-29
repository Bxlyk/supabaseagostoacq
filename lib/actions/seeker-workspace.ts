"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isId, isObject, isOptionalId, oneOf, text, timestamp } from "@/lib/actions/validate";
import { getAiProvider } from "@/lib/ai";
import { parseResumeContent } from "@/lib/resume/content";
import { hasResumeContent, renderResumePdf } from "@/lib/resume/pdf";
import type { FileBytes } from "@/lib/resume/redacted-file";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

const TONES = ["professional", "warm", "concise"] as const;
const GOALS = ["referral", "informational", "follow_up", "cold_email", "thank_you"] as const;
const CHANNELS = ["linkedin", "email"] as const;
const CONTACT_STATUSES = ["to_contact", "contacted", "replied", "meeting", "referred", "closed"] as const;

function refresh() {
  revalidatePath("/app", "layout");
}

/** FE-025: the resume as a PDF. Staff can export a seeker's resume too. */
export async function exportResumePdf(resumeId: string): Promise<ActionResult<FileBytes>> {
  const who = await actor(["seeker", "staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(resumeId)) return fail("Resume not found.");
  const supabase = await createClient();
  const { data: resume, error } = await supabase.from("resumes").select("seeker_id, title, content, resume_text, tailored_for_title").eq("id", resumeId).maybeSingle();
  if (error) return dbError(error, "Could not load the resume.");
  if (!resume) return fail("Resume not found.");
  const content = parseResumeContent(resume.content);
  if (!hasResumeContent(content) && !resume.resume_text?.trim()) return fail("Add some content to this resume before exporting it.");

  const [{ data: profile }, { data: seeker }] = await Promise.all([
    supabase.from("profiles").select("full_name, email, phone, location").eq("id", resume.seeker_id).maybeSingle(),
    supabase.from("seeker_profiles").select("linkedin_url, desired_title").eq("id", resume.seeker_id).maybeSingle(),
  ]);
  const name = profile?.full_name?.trim() || resume.title;
  const pdf = renderResumePdf({
    name,
    headline: resume.tailored_for_title ?? seeker?.desired_title ?? null,
    contact: [profile?.email, profile?.phone, profile?.location, seeker?.linkedin_url],
    title: resume.title,
    content,
    fallbackText: resume.resume_text,
  });
  const slug = `${name} ${resume.title}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "resume";
  return { ok: true, data: { fileName: `${slug}.pdf`, mimeType: "application/pdf", base64: pdf.toString("base64") } };
}

export type AnswerFeedbackResult = { score: number; feedback: string; strengths: string[]; improvements: string[] };

/** FE-030: saves and grades one answer right away. The answer is locked afterwards. */
export async function gradeInterviewAnswer(answerId: string, answer?: string): Promise<ActionResult<AnswerFeedbackResult>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(answerId)) return fail("Question not found.");
  if (answer !== undefined && (typeof answer !== "string" || answer.length > 10000)) return fail("That answer is too long.");
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("interview_session_answers")
    .select("id, session_id, question, answer, graded_at")
    .eq("id", answerId)
    .eq("seeker_id", who.user.id)
    .maybeSingle();
  if (error) return dbError(error);
  if (!row) return fail("Question not found.");
  if (row.graded_at) return fail("This answer has already been graded.");
  const { data: session } = await supabase.from("interview_sessions").select("role_title, status").eq("id", row.session_id).maybeSingle();
  if (session?.status !== "in_progress") return fail("This practice session is finished.");

  const finalAnswer = answer ?? row.answer ?? "";
  if (!finalAnswer.trim()) return fail("Write an answer first.");
  if (answer !== undefined) {
    const { error: saveError } = await supabase.from("interview_session_answers").update({ answer }).eq("id", answerId);
    if (saveError) return dbError(saveError, "Could not save your answer.");
  }

  let graded;
  try {
    graded = await getAiProvider().gradeInterviewAnswer({ roleTitle: session.role_title, question: row.question, answer: finalAnswer });
  } catch {
    return fail("Feedback is unavailable right now. Your answer is saved.");
  }
  const score = Math.min(Math.max(Math.round(graded.score) || 0, 0), 100);
  const feedback = { feedback: graded.feedback, strengths: graded.strengths, improvements: graded.improvements };
  const { data: saved, error: gradeError } = await createAdminClient()
    .from("interview_session_answers")
    .update({ answer: finalAnswer, score, feedback: feedback as Json, graded_at: new Date().toISOString() })
    .eq("id", answerId)
    .eq("seeker_id", who.user.id)
    .is("graded_at", null)
    .select("id");
  if (gradeError) return dbError(gradeError, "Could not save feedback.");
  if (!saved?.length) return fail("This answer has already been graded.");
  return { ok: true, data: { score, ...feedback } };
}

/** FE-032: a hand-written cover letter linked to a match or an application. */
export async function createCoverLetter(input: {
  title?: string | null;
  body: string;
  tone?: string;
  jobMatchId?: string | null;
  applicationId?: string | null;
  jobTitle?: string | null;
  company?: string | null;
}): Promise<ActionResult<{ coverLetterId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || typeof input.body !== "string") return fail("Write the letter first.");
  if (input.body.length > 20000) return fail("The letter is too long.");
  if (input.tone !== undefined && !oneOf(TONES, input.tone)) return fail("Pick a tone.");
  if (!isOptionalId(input.jobMatchId) || !isOptionalId(input.applicationId)) return fail("Pick a job to link.");
  if (input.jobMatchId && input.applicationId) return fail("Link the letter to one job.");

  const supabase = await createClient();
  let jobTitle = text(input.jobTitle, 200);
  let company = text(input.company, 200);
  if (input.jobMatchId || input.applicationId) {
    const table = input.jobMatchId ? "job_matches" : "applications";
    const { data: job } = await supabase
      .from(table)
      .select("job_title, company")
      .eq("id", (input.jobMatchId || input.applicationId) as string)
      .eq("seeker_id", who.user.id)
      .maybeSingle();
    if (!job) return fail("Job not found.");
    jobTitle ??= text(job.job_title, 200);
    company ??= text(job.company, 200);
  }
  const title = text(input.title, 200) ?? (jobTitle ? `${jobTitle}${company ? ` at ${company}` : ""}`.slice(0, 200) : null);
  if (!title) return fail("Give the letter a title.");
  const { data, error } = await supabase
    .from("cover_letters")
    .insert({
      seeker_id: who.user.id,
      title,
      body: input.body,
      tone: input.tone ?? "professional",
      job_match_id: input.jobMatchId || null,
      application_id: input.applicationId || null,
      job_title: jobTitle,
      company,
      source: "manual",
    })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not save the cover letter.");
  refresh();
  return { ok: true, data: { coverLetterId: data.id } };
}

/** FE-032: links an existing letter to a match or application, or unlinks it. */
export async function linkCoverLetter(coverLetterId: string, link: { jobMatchId?: string | null; applicationId?: string | null }): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(coverLetterId)) return fail("Cover letter not found.");
  if (!isObject(link) || !isOptionalId(link.jobMatchId) || !isOptionalId(link.applicationId)) return fail("Pick a job to link.");
  if (link.jobMatchId && link.applicationId) return fail("Link the letter to one job.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cover_letters")
    .update({ job_match_id: link.jobMatchId || null, application_id: link.applicationId || null })
    .eq("id", coverLetterId)
    .select("id");
  if (error) return dbError(error, "Could not link the cover letter.");
  if (!data?.length) return fail("Cover letter not found.");
  refresh();
  return { ok: true };
}

/** FE-033: a hand-written outreach draft. */
export async function createOutreach(input: { contactId?: string | null; goal: string; channel: string; subject?: string | null; body: string }): Promise<ActionResult<{ messageId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Write the message first.");
  if (!oneOf(GOALS, input.goal)) return fail("Pick what the message is for.");
  if (!oneOf(CHANNELS, input.channel)) return fail("Pick LinkedIn or email.");
  if (!isOptionalId(input.contactId)) return fail("Contact not found.");
  if (typeof input.body !== "string" || !input.body.trim()) return fail("The message can't be empty.");
  if (input.body.length > 5000) return fail("Messages can be up to 5,000 characters.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("outreach_messages")
    .insert({
      seeker_id: who.user.id,
      contact_id: input.contactId || null,
      goal: input.goal,
      channel: input.channel,
      subject: input.channel === "email" ? text(input.subject, 300) : null,
      body: input.body,
      source: "manual",
    })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not save the message.");
  refresh();
  return { ok: true, data: { messageId: data.id } };
}

/** FE-033: moves a contact along without resending the whole form. */
export async function setContactStatus(contactId: string, status: string, nextFollowUpAt?: string | null): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(contactId)) return fail("Contact not found.");
  if (!oneOf(CONTACT_STATUSES, status)) return fail("Pick a status.");
  const patch: { status: string; next_follow_up_at?: string | null } = { status };
  if (nextFollowUpAt !== undefined) {
    const when = nextFollowUpAt ? timestamp(nextFollowUpAt) : null;
    if (nextFollowUpAt && !when) return fail("Pick a follow-up date.");
    patch.next_follow_up_at = when;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("networking_contacts").update(patch).eq("id", contactId).select("id");
  if (error) return dbError(error, "Could not update the contact.");
  if (!data?.length) return fail("Contact not found.");
  refresh();
  return { ok: true };
}

/** FE-062: changes when a share link expires. */
export async function setResumeShareExpiry(shareId: string, expiresInDays: number): Promise<ActionResult<{ expiresAt: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(shareId)) return fail("Link not found.");
  if (!Number.isInteger(expiresInDays) || expiresInDays < 1 || expiresInDays > 180) return fail("Links can last 1 to 180 days.");
  const expiresAt = new Date(Date.now() + expiresInDays * 86_400_000 - 60_000).toISOString();
  const supabase = await createClient();
  const { data, error } = await supabase.from("resume_shares").update({ expires_at: expiresAt }).eq("id", shareId).is("revoked_at", null).select("id");
  if (error) return dbError(error, "Could not update the link.");
  if (!data?.length) return fail("This link is no longer active.");
  refresh();
  return { ok: true, data: { expiresAt } };
}

/** FE-062: removes a share link and its comments. */
export async function deleteResumeShare(shareId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(shareId)) return fail("Link not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("resume_shares").delete().eq("id", shareId).select("id");
  if (error) return dbError(error, "Could not delete the link.");
  if (!data?.length) return fail("Link not found.");
  refresh();
  return { ok: true };
}

/** Marks the seeker ready for job matching. Staff matching on job orders then includes them. */
export async function completeOnboarding(): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  const supabase = await createClient();
  const { data: seeker, error } = await supabase
    .from("seeker_profiles")
    .select("onboarding_complete, desired_title, skills, resume_text")
    .eq("id", who.user.id)
    .maybeSingle();
  if (error) return dbError(error);
  if (!seeker) return fail("Profile not found.");
  if (seeker.onboarding_complete) return { ok: true };
  if (!seeker.resume_text?.trim() && !seeker.skills?.length && !seeker.desired_title?.trim()) {
    return fail("Add a resume, your skills or the role you want first.");
  }
  const { data: updated, error: updateError } = await supabase
    .from("seeker_profiles")
    .update({ onboarding_complete: true })
    .eq("id", who.user.id)
    .select("id");
  if (updateError) return dbError(updateError, "Could not finish setting up your profile.");
  if (!updated?.length) return fail("Profile not found.");
  refresh();
  return { ok: true };
}
