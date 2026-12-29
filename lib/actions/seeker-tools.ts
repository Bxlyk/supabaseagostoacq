"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isDate, isEmail, isId, isMoney, isNumberIn, isObject, isOptionalId, oneOf, stringList, text, timestamp, webUrl } from "@/lib/actions/validate";
import { AI_UNAVAILABLE, clampScore, tryAi } from "@/lib/ai/safe";
import type { OutreachGoal } from "@/lib/ai/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { consumeAiUsage } from "@/lib/usage";
import type { Json, TablesUpdate } from "@/lib/supabase/database.types";

const STAGES = ["target", "resume", "applying", "interview", "offer", "hired"] as const;
const TONES = ["professional", "warm", "concise"] as const;
const GOALS = ["referral", "informational", "follow_up", "cold_email", "thank_you"] as const;
const CHANNELS = ["linkedin", "email"] as const;
const RELATIONSHIPS = ["alumni", "former_colleague", "friend", "recruiter", "hiring_manager", "referral", "other"] as const;
const CONTACT_STATUSES = ["to_contact", "contacted", "replied", "meeting", "referred", "closed"] as const;
const LEARNING_KINDS = ["lesson", "template", "guide", "video"] as const;
const AUDIENCES = ["seeker", "client", "all"] as const;

type Tone = (typeof TONES)[number];
type Channel = (typeof CHANNELS)[number];

function refreshSeekerTools() {
  revalidatePath("/app", "layout");
}

async function primaryResumeText(seekerId: string): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("resumes")
    .select("resume_text")
    .eq("seeker_id", seekerId)
    .order("is_primary", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.resume_text ?? "";
}

// ---------------------------------------------------------------------------
// Search plan
// ---------------------------------------------------------------------------

/** Creates the seeker's plan (with the default checklist) if it doesn't exist yet. */
export async function ensureSearchPlan(): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("ensure_my_search_plan");
  if (error) return dbError(error, "Could not set up your plan.");
  return { ok: true };
}

export async function updateSearchPlan(input: {
  targetTitle?: string | null;
  targetLocation?: string | null;
  targetSalaryMin?: number | null;
  targetDate?: string | null;
  stage?: string;
}): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Nothing to update.");
  if (input.stage !== undefined && !oneOf(STAGES, input.stage)) return fail("Pick a stage.");
  if (input.targetSalaryMin != null && !isMoney(input.targetSalaryMin)) return fail("Enter a valid salary.");
  if (input.targetDate && !isDate(input.targetDate)) return fail("Pick a valid date.");
  const patch: TablesUpdate<"search_plans"> = {
    ...(input.targetTitle !== undefined && { target_title: text(input.targetTitle, 200) }),
    ...(input.targetLocation !== undefined && { target_location: text(input.targetLocation, 200) }),
    ...(input.targetSalaryMin !== undefined && { target_salary_min: input.targetSalaryMin }),
    ...(input.targetDate !== undefined && { target_date: input.targetDate || null }),
    ...(input.stage !== undefined && { stage: input.stage }),
  };
  if (!Object.keys(patch).length) return fail("Nothing to update.");
  const supabase = await createClient();
  const { error: planError } = await supabase.schema("api").rpc("ensure_my_search_plan");
  if (planError) return dbError(planError, "Could not save your plan.");
  const { data, error } = await supabase.from("search_plans").update(patch).eq("seeker_id", who.user.id).select("seeker_id");
  if (error) return dbError(error, "Could not save your plan.");
  if (!data?.length) return fail("Could not save your plan.");
  refreshSeekerTools();
  return { ok: true };
}

/** Ticks or unticks one checklist step by its key. */
export async function setChecklistItem(key: string, done: boolean): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (typeof key !== "string" || typeof done !== "boolean") return fail("That step isn't on your plan.");
  const supabase = await createClient();
  const { data: plan } = await supabase.from("search_plans").select("checklist").eq("seeker_id", who.user.id).maybeSingle();
  if (!plan || !Array.isArray(plan.checklist)) return fail("Set up your plan first.");
  let found = false;
  const checklist = plan.checklist.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item) || item.key !== key) return item;
    found = true;
    return { ...item, done, done_at: done ? new Date().toISOString() : null };
  });
  if (!found) return fail("That step isn't on your plan.");
  const { error } = await supabase.from("search_plans").update({ checklist }).eq("seeker_id", who.user.id);
  if (error) return dbError(error, "Could not update your plan.");
  refreshSeekerTools();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Cover letters
// ---------------------------------------------------------------------------

/** Drafts a cover letter with AI for a match, an application, or typed-in job details. */
export async function generateCoverLetter(input: {
  jobMatchId?: string;
  applicationId?: string;
  jobTitle?: string;
  company?: string;
  jobDescription?: string;
  tone?: string;
}): Promise<ActionResult<{ coverLetterId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Add the job title and company.");
  if (!isOptionalId(input.jobMatchId) || !isOptionalId(input.applicationId)) return fail("Job not found.");
  const tone: Tone = oneOf(TONES, input.tone) ? input.tone : "professional";
  const supabase = await createClient();

  let jobTitle = text(input.jobTitle, 200);
  let company = text(input.company, 200);
  let jobDescription = text(input.jobDescription, 20000);
  if (input.jobMatchId) {
    const { data } = await supabase.from("job_matches").select("job_title, company").eq("id", input.jobMatchId).maybeSingle();
    if (!data) return fail("Job not found.");
    jobTitle = data.job_title;
    company = data.company;
    if (input.applicationId) {
      const { data: linked } = await supabase.from("applications").select("id").eq("id", input.applicationId).maybeSingle();
      if (!linked) return fail("Application not found.");
    }
  } else if (input.applicationId) {
    const { data } = await supabase.from("applications").select("job_title, company, job_description").eq("id", input.applicationId).maybeSingle();
    if (!data) return fail("Application not found.");
    jobTitle = data.job_title;
    company = data.company;
    jobDescription = data.job_description ?? jobDescription;
  }
  if (!jobTitle || !company) return fail("Add the job title and company.");

  const usage = await consumeAiUsage(who.user.id, "cover_letter");
  if (!usage.ok) return usage;

  const resumeText = await primaryResumeText(who.user.id);
  const letter = await tryAi((ai) => ai.coverLetter({ seekerName: who.user.fullName ?? "", resumeText, jobTitle, company, jobDescription, tone }));
  if (!letter?.body?.trim()) return fail(AI_UNAVAILABLE);
  const { data, error } = await supabase
    .from("cover_letters")
    .insert({
      seeker_id: who.user.id,
      title: `${jobTitle} at ${company}`.slice(0, 200),
      job_match_id: input.jobMatchId || null,
      application_id: input.applicationId || null,
      job_title: jobTitle.slice(0, 200),
      company: company.slice(0, 200),
      tone,
      body: letter.body.slice(0, 20000),
      source: "ai",
    })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not save the cover letter.");
  refreshSeekerTools();
  return { ok: true, data: { coverLetterId: data.id } };
}

/** Creates (no id) or edits a cover letter by hand. */
export async function saveCoverLetter(
  input: { title: string; body: string; tone?: string; jobTitle?: string | null; company?: string | null },
  coverLetterId?: string,
): Promise<ActionResult<{ coverLetterId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || typeof input.body !== "string") return fail("Write the letter first.");
  if (coverLetterId && !isId(coverLetterId)) return fail("Cover letter not found.");
  const title = text(input.title, 200);
  if (!title) return fail("Give the letter a title.");
  if (input.body.length > 20000) return fail("The letter is too long.");
  const fields = {
    title,
    body: input.body,
    ...(input.jobTitle !== undefined && { job_title: text(input.jobTitle, 200) }),
    ...(input.company !== undefined && { company: text(input.company, 200) }),
    ...(oneOf(TONES, input.tone) && { tone: input.tone }),
  };
  const supabase = await createClient();
  const query = coverLetterId
    ? supabase.from("cover_letters").update(fields).eq("id", coverLetterId).select("id").single()
    : supabase.from("cover_letters").insert({ ...fields, seeker_id: who.user.id, source: "manual" }).select("id").single();
  const { data, error } = await query;
  if (error || !data) return dbError(error, "Could not save the cover letter.");
  refreshSeekerTools();
  return { ok: true, data: { coverLetterId: data.id } };
}

export async function deleteCoverLetter(coverLetterId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(coverLetterId)) return fail("Cover letter not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("cover_letters").delete().eq("id", coverLetterId).select("id");
  if (error) return dbError(error, "Could not delete the cover letter.");
  if (!data?.length) return fail("Cover letter not found.");
  refreshSeekerTools();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Networking contacts and outreach
// ---------------------------------------------------------------------------

export async function saveContact(
  input: {
    fullName: string;
    company?: string | null;
    roleTitle?: string | null;
    email?: string | null;
    linkedinUrl?: string | null;
    relationship?: string | null;
    status?: string;
    nextFollowUpAt?: string | null;
    notes?: string | null;
  },
  contactId?: string,
): Promise<ActionResult<{ contactId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Add the contact's name.");
  if (contactId && !isId(contactId)) return fail("Contact not found.");
  const fullName = text(input.fullName, 200);
  if (!fullName) return fail("Add the contact's name.");
  if (input.status !== undefined && !oneOf(CONTACT_STATUSES, input.status)) return fail("Pick a status.");
  const email = text(input.email, 320);
  if (email && !isEmail(email)) return fail("Enter a valid email address.");
  const linkedin = webUrl(input.linkedinUrl, 500);
  if (linkedin === "invalid") return fail("Enter a LinkedIn link that starts with https://.");
  if (input.relationship && !oneOf(RELATIONSHIPS, input.relationship)) return fail("Pick how you know this person.");
  const followUp = input.nextFollowUpAt ? timestamp(input.nextFollowUpAt) : null;
  if (input.nextFollowUpAt && !followUp) return fail("Pick a follow-up date.");
  const fields = {
    full_name: fullName,
    ...(input.company !== undefined && { company: text(input.company, 200) }),
    ...(input.roleTitle !== undefined && { role_title: text(input.roleTitle, 200) }),
    ...(input.email !== undefined && { email }),
    ...(input.linkedinUrl !== undefined && { linkedin_url: linkedin }),
    ...(input.relationship !== undefined && { relationship: input.relationship || null }),
    ...(input.nextFollowUpAt !== undefined && { next_follow_up_at: followUp }),
    ...(input.notes !== undefined && { notes: text(input.notes, 5000) }),
    ...(input.status !== undefined && { status: input.status }),
  };
  const supabase = await createClient();
  const query = contactId
    ? supabase.from("networking_contacts").update(fields).eq("id", contactId).select("id").single()
    : supabase.from("networking_contacts").insert({ ...fields, seeker_id: who.user.id }).select("id").single();
  const { data, error } = await query;
  if (error || !data) return dbError(error, "Could not save the contact.");
  refreshSeekerTools();
  return { ok: true, data: { contactId: data.id } };
}

export async function deleteContact(contactId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(contactId)) return fail("Contact not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("networking_contacts").delete().eq("id", contactId).select("id");
  if (error) return dbError(error, "Could not delete the contact.");
  if (!data?.length) return fail("Contact not found.");
  refreshSeekerTools();
  return { ok: true };
}

/** Drafts an outreach message with AI for one of the seeker's contacts. */
export async function generateOutreach(input: { contactId: string; goal: string; channel: string }): Promise<ActionResult<{ messageId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !isId(input.contactId)) return fail("Contact not found.");
  if (!oneOf(GOALS, input.goal)) return fail("Pick what the message is for.");
  if (!oneOf(CHANNELS, input.channel)) return fail("Pick LinkedIn or email.");
  const goal: OutreachGoal = input.goal;
  const channel: Channel = input.channel;
  const supabase = await createClient();
  const [{ data: contact }, { data: plan }] = await Promise.all([
    supabase.from("networking_contacts").select("full_name, company, role_title").eq("id", input.contactId).maybeSingle(),
    supabase.from("search_plans").select("target_title").eq("seeker_id", who.user.id).maybeSingle(),
  ]);
  if (!contact) return fail("Contact not found.");

  const usage = await consumeAiUsage(who.user.id, "outreach");
  if (!usage.ok) return usage;

  const draft = await tryAi((ai) => ai.outreachMessage({
    seekerName: who.user.fullName ?? "",
    contactName: contact.full_name,
    contactCompany: contact.company,
    contactRole: contact.role_title,
    goal,
    channel,
    targetTitle: plan?.target_title ?? null,
  }));
  if (!draft?.body?.trim()) return fail(AI_UNAVAILABLE);
  const { data, error } = await supabase
    .from("outreach_messages")
    .insert({
      seeker_id: who.user.id,
      contact_id: input.contactId,
      goal,
      channel,
      subject: channel === "email" ? text(draft.subject, 300) : null,
      body: draft.body.slice(0, 5000),
      source: "ai",
    })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not save the message.");
  refreshSeekerTools();
  return { ok: true, data: { messageId: data.id } };
}

export async function updateOutreach(messageId: string, input: { subject?: string | null; body?: string }): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(messageId)) return fail("Message not found.");
  if (!isObject(input) || (input.subject === undefined && input.body === undefined)) return fail("Nothing to update.");
  if (input.body !== undefined && (typeof input.body !== "string" || !input.body.trim())) return fail("The message can't be empty.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("outreach_messages")
    .update({
      ...(input.subject !== undefined && { subject: text(input.subject, 300) }),
      ...(input.body !== undefined && { body: input.body.slice(0, 5000) }),
    })
    .eq("id", messageId)
    .select("id");
  if (error) return dbError(error, "Could not save the message.");
  if (!data?.length) return fail("Message not found.");
  refreshSeekerTools();
  return { ok: true };
}

/** Marks a message sent; the contact's last-contacted and follow-up dates update in the database. */
export async function markOutreachSent(messageId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(messageId)) return fail("Message not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("outreach_messages").update({ status: "sent" }).eq("id", messageId).select("id");
  if (error) return dbError(error, "Could not update the message.");
  if (!data?.length) return fail("Message not found.");
  refreshSeekerTools();
  return { ok: true };
}

export async function deleteOutreach(messageId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(messageId)) return fail("Message not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("outreach_messages").delete().eq("id", messageId).select("id");
  if (error) return dbError(error, "Could not delete the message.");
  if (!data?.length) return fail("Message not found.");
  refreshSeekerTools();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Mock interviews
// ---------------------------------------------------------------------------

/** Starts a practice session; questions come from the AI provider and are written by the server. */
export async function startMockInterview(input: {
  roleTitle: string;
  jobMatchId?: string;
  applicationId?: string;
  mode?: "text" | "voice";
  questionCount?: number;
}): Promise<ActionResult<{ sessionId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Add the role you're practicing for.");
  const roleTitle = text(input.roleTitle, 200);
  if (!roleTitle || roleTitle.length < 2) return fail("Add the role you're practicing for.");
  if (!isOptionalId(input.jobMatchId) || !isOptionalId(input.applicationId)) return fail("Job not found.");
  const count = isNumberIn(input.questionCount, -Infinity, Infinity) ? Math.min(Math.max(Math.round(input.questionCount), 1), 10) : 5;
  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from("interview_sessions")
    .insert({
      seeker_id: who.user.id,
      role_title: roleTitle,
      job_match_id: input.jobMatchId || null,
      application_id: input.applicationId || null,
      mode: input.mode === "voice" ? "voice" : "text",
    })
    .select("id")
    .single();
  if (error || !session) return dbError(error, "Could not start the practice session.");

  const usage = await consumeAiUsage(who.user.id, "mock_interview");
  if (!usage.ok) {
    await supabase.from("interview_sessions").delete().eq("id", session.id);
    return usage;
  }
  const generated = await tryAi((ai) => ai.interviewQuestions({ roleTitle, count }));
  if (!generated) {
    await supabase.from("interview_sessions").delete().eq("id", session.id);
    return fail(AI_UNAVAILABLE);
  }
  const questions = generated
    .filter((q) => typeof q === "string")
    .map((q) => q.trim().slice(0, 1000))
    .filter((q) => q.length >= 5)
    .slice(0, count);
  const { error: insertError } = await createAdminClient()
    .from("interview_session_answers")
    .insert(questions.map((question, i) => ({ session_id: session.id, seeker_id: who.user.id, position: i + 1, question })));
  if (insertError || questions.length === 0) {
    await supabase.from("interview_sessions").delete().eq("id", session.id);
    return dbError(insertError, "Could not prepare questions. Try again.");
  }
  refreshSeekerTools();
  return { ok: true, data: { sessionId: session.id } };
}

export async function saveInterviewAnswer(answerId: string, answer: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(answerId)) return fail("Question not found.");
  if (typeof answer !== "string") return fail("Write an answer first.");
  if (answer.length > 10000) return fail("That answer is too long.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("interview_session_answers").update({ answer }).eq("id", answerId).select("id");
  if (error) return dbError(error, "Could not save your answer.");
  if (!data?.length) return fail("Question not found.");
  return { ok: true };
}

/** Grades every answered question and closes the session. Scores are written with the service role. */
export async function finishMockInterview(sessionId: string): Promise<ActionResult<{ score: number }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(sessionId)) return fail("Practice session not found.");
  const supabase = await createClient();
  const [{ data: session }, { data: answers }] = await Promise.all([
    supabase.from("interview_sessions").select("id, role_title, status").eq("id", sessionId).maybeSingle(),
    supabase.from("interview_session_answers").select("id, question, answer, score, graded_at").eq("session_id", sessionId).order("position"),
  ]);
  if (!session) return fail("Practice session not found.");
  if (session.status !== "in_progress") return fail("This session is already finished.");
  const answered = (answers ?? []).filter((a) => a.answer?.trim());
  if (answered.length === 0) return fail("Answer at least one question first.");

  const admin = createAdminClient();
  const scores: number[] = [];
  for (const a of answered) {
    if (a.graded_at && a.score != null) {
      scores.push(a.score);
      continue;
    }
    const graded = await tryAi((ai) => ai.gradeInterviewAnswer({ roleTitle: session.role_title, question: a.question, answer: a.answer ?? "" }));
    if (!graded) return fail(AI_UNAVAILABLE);
    const score = clampScore(graded.score);
    const { error } = await admin
      .from("interview_session_answers")
      .update({
        score,
        feedback: { feedback: graded.feedback, strengths: graded.strengths, improvements: graded.improvements } as Json,
        graded_at: new Date().toISOString(),
      })
      .eq("id", a.id)
      .eq("seeker_id", who.user.id);
    if (error) return dbError(error, "Could not save feedback.");
    scores.push(score);
  }
  const overall = Math.round(scores.reduce((sum, s) => sum + s, 0) / (answers?.length || 1));
  const { error } = await admin
    .from("interview_sessions")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
      overall_score: overall,
      overall_feedback: `You answered ${answered.length} of ${answers?.length ?? 0} questions.`,
    })
    .eq("id", session.id)
    .eq("seeker_id", who.user.id);
  if (error) return dbError(error, "Could not finish the session.");
  refreshSeekerTools();
  return { ok: true, data: { score: overall } };
}

export async function deleteMockInterview(sessionId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(sessionId)) return fail("Practice session not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("interview_sessions").delete().eq("id", sessionId).select("id");
  if (error) return dbError(error, "Could not delete the session.");
  if (!data?.length) return fail("Practice session not found.");
  refreshSeekerTools();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Resume share links
// ---------------------------------------------------------------------------

export async function createResumeShare(
  resumeId: string,
  input: { allowComments?: boolean; expiresInDays?: number | null } = {},
): Promise<ActionResult<{ shareId: string; token: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(resumeId)) return fail("Resume not found.");
  if (!isObject(input)) return fail("Could not create the link.");
  const days = input.expiresInDays === undefined ? 30 : input.expiresInDays;
  if (days !== null && (!Number.isInteger(days) || days < 1 || days > 180)) return fail("Links can last 1 to 180 days.");
  if (input.allowComments !== undefined && typeof input.allowComments !== "boolean") return fail("Choose whether comments are allowed.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resume_shares")
    .insert({
      resume_id: resumeId,
      seeker_id: who.user.id,
      allow_comments: input.allowComments ?? true,
      expires_at: days === null ? null : new Date(Date.now() + days * 86_400_000 - 60_000).toISOString(),
    })
    .select("id, token")
    .single();
  if (error || !data) return dbError(error, "Could not create the link.");
  refreshSeekerTools();
  return { ok: true, data: { shareId: data.id, token: data.token } };
}

export async function setResumeShareComments(shareId: string, allowComments: boolean): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(shareId)) return fail("Link not found.");
  const supabase = await createClient();
  if (typeof allowComments !== "boolean") return fail("Choose whether comments are allowed.");
  const { data, error } = await supabase.from("resume_shares").update({ allow_comments: allowComments }).eq("id", shareId).select("id");
  if (error) return dbError(error, "Could not update the link.");
  if (!data?.length) return fail("Link not found.");
  refreshSeekerTools();
  return { ok: true };
}

export async function revokeResumeShare(shareId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(shareId)) return fail("Link not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("resume_shares").update({ revoked_at: new Date().toISOString() }).eq("id", shareId).select("id");
  if (error) return dbError(error, "Could not turn off the link.");
  if (!data?.length) return fail("Link not found.");
  refreshSeekerTools();
  return { ok: true };
}

export async function resolveShareComment(commentId: string, resolved: boolean): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(commentId)) return fail("Comment not found.");
  const supabase = await createClient();
  if (typeof resolved !== "boolean") return fail("Could not update the comment.");
  const { data, error } = await supabase.from("resume_share_comments").update({ is_resolved: resolved }).eq("id", commentId).select("id");
  if (error) return dbError(error, "Could not update the comment.");
  if (!data?.length) return fail("Comment not found.");
  refreshSeekerTools();
  return { ok: true };
}

export async function deleteShareComment(commentId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(commentId)) return fail("Comment not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("resume_share_comments").delete().eq("id", commentId).select("id");
  if (error) return dbError(error, "Could not delete the comment.");
  if (!data?.length) return fail("Comment not found.");
  refreshSeekerTools();
  return { ok: true };
}

/** Anyone holding a share link can comment (no sign-in). The database checks the link and rate limit. */
export async function commentOnSharedResume(token: string, authorName: string, body: string): Promise<ActionResult> {
  const name = text(authorName, 80);
  const comment = text(body, 2000);
  if (typeof token !== "string" || !/^[0-9a-f]{48}$/.test(token)) return fail("This link is no longer active.");
  if (!name) return fail("Add your name.");
  if (!comment) return fail("Write a comment.");
  const { error } = await createAdminClient()
    .schema("api")
    .rpc("server_add_resume_share_comment", { p_token: token, p_author_name: name, p_body: comment });
  if (error) return dbError(error, "Could not post your comment.");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Learning hub
// ---------------------------------------------------------------------------

export async function setLessonComplete(contentId: string, done: boolean): Promise<ActionResult> {
  const who = await actor(["seeker", "client"]);
  if ("error" in who) return fail(who.error);
  if (!isId(contentId)) return fail("Lesson not found.");
  if (typeof done !== "boolean") return fail("Could not save your progress.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("learning_progress")
    .upsert(
      { user_id: who.user.id, content_id: contentId, completed_at: done ? new Date().toISOString() : null },
      { onConflict: "user_id,content_id" },
    );
  if (error) return dbError(error, "Could not save your progress.");
  revalidatePath(who.user.role === "client" ? "/employer" : "/app", "layout");
  return { ok: true };
}

/** Staff create (no id) or edit learning hub content. */
export async function saveLearningContent(
  input: {
    slug: string;
    kind: string;
    title: string;
    summary?: string | null;
    body?: string | null;
    url?: string | null;
    tags?: string[];
    audience?: string;
    isPremium?: boolean;
    isPublished?: boolean;
    position?: number;
  },
  contentId?: string,
): Promise<ActionResult<{ contentId: string }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input) || !oneOf(LEARNING_KINDS, input.kind)) return fail("Pick a content type.");
  if (contentId && !isId(contentId)) return fail("Content not found.");
  if (input.audience !== undefined && !oneOf(AUDIENCES, input.audience)) return fail("Pick who it's for.");
  const title = text(input.title, 200);
  if (!title || title.length < 2) return fail("Add a title.");
  const slug = text(input.slug, 200)?.toLowerCase() ?? "";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return fail("Use lowercase letters, numbers and dashes for the link name.");
  const url = webUrl(input.url, 1000);
  if (url === "invalid") return fail("Enter a link that starts with https://.");
  if (input.body != null && (typeof input.body !== "string" || input.body.length > 100000)) return fail("The content is too long.");
  for (const flag of [input.isPremium, input.isPublished]) if (flag !== undefined && typeof flag !== "boolean") return fail("Check the content settings.");
  if (input.position !== undefined && (!Number.isInteger(input.position) || !isNumberIn(input.position, 0, 10000))) return fail("Pick a position.");
  const fields = {
    slug,
    kind: input.kind,
    title,
    ...(input.summary !== undefined && { summary: text(input.summary, 1000) }),
    ...(input.body !== undefined && { body: input.body || null }),
    ...(input.url !== undefined && { url }),
    ...(input.tags !== undefined && { tags: stringList(input.tags, 40, 20) }),
    ...(input.isPremium !== undefined && { is_premium: input.isPremium }),
    ...(input.isPublished !== undefined && { is_published: input.isPublished }),
    ...(input.position !== undefined && { position: input.position }),
    ...(input.audience !== undefined && { audience: input.audience }),
  };
  const supabase = await createClient();
  const query = contentId
    ? supabase.from("learning_content").update(fields).eq("id", contentId).select("id").single()
    : supabase.from("learning_content").insert(fields).select("id").single();
  const { data, error } = await query;
  if (error || !data) return dbError(error, "Could not save the content.");
  revalidatePath("/", "layout");
  return { ok: true, data: { contentId: data.id } };
}
