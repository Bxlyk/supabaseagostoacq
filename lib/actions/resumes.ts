"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { AI_UNAVAILABLE, clampScore, tryAi } from "@/lib/ai/safe";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isId, isObject, isOptionalId, text as clean } from "@/lib/actions/validate";
import { parseResumeContent } from "@/lib/resume/content";
import {
  ExtractionError,
  RESUME_MAX_BYTES,
  RESUME_MIME_TYPES,
  extractFileForReview,
  extractResumeText,
  isResumeMime,
} from "@/lib/resume/extract";
import { containsIdentity, redactResumeDraft } from "@/lib/resume/redact";
import { readRedactedResumeFile } from "@/lib/resume/redacted-file";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { consumeAiUsage } from "@/lib/usage";
import type { Json } from "@/lib/supabase/database.types";

const SIGNED_URL_SECONDS = 300;

function refreshSeeker() {
  revalidatePath("/app", "layout");
}

/**
 * Seeker uploads a resume file. The file goes to `resumes/{uid}/...` under the seeker's
 * own storage rights; text extraction and scoring run here on the server.
 */
export async function uploadResume(formData: FormData): Promise<ActionResult<{ resumeId: string; extracted: boolean; message: string | null }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);

  if (!(formData instanceof FormData)) return fail("Choose a file to upload.");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a file to upload.");
  if (file.size > RESUME_MAX_BYTES) return fail("Resumes must be 10 MB or smaller.");
  if (!isResumeMime(file.type)) return fail("Upload a PDF, Word (.docx) or text file.");
  const title = (formData.get("title")?.toString().trim() || file.name.replace(/\.[^.]+$/, "")).slice(0, 120) || "My resume";

  const supabase = await createClient();
  const { data: row, error: insertError } = await supabase
    .from("resumes")
    .insert({ seeker_id: who.user.id, title, source: "upload" })
    .select("id")
    .single();
  if (insertError || !row) return dbError(insertError, "Could not save your resume.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const path = `${who.user.id}/${row.id}-${randomUUID()}.${RESUME_MIME_TYPES[file.type]}`;
  const { error: uploadError } = await supabase.storage.from("resumes").upload(path, bytes, { contentType: file.type });
  if (uploadError) {
    await supabase.from("resumes").delete().eq("id", row.id);
    return fail("Upload failed. Try again.");
  }

  let text: string | null = null;
  let extractionError: string | null = null;
  try {
    text = await extractResumeText(bytes, file.type);
  } catch (e) {
    extractionError = e instanceof ExtractionError ? e.message : "We couldn't read this file.";
  }

  const admin = createAdminClient();
  const { error: serverError } = await admin
    .from("resumes")
    .update({
      file_path: path,
      file_name: file.name.slice(0, 200),
      file_mime: file.type,
      resume_text: text,
      extraction_status: text ? "done" : "failed",
      extraction_error: extractionError,
    })
    .eq("id", row.id)
    .eq("seeker_id", who.user.id);
  if (serverError) return dbError(serverError, "Could not save your resume.");

  if (text) {
    const scored = await scoreResume(row.id);
    if (!scored.ok) extractionError = scored.error;
  }

  refreshSeeker();
  return { ok: true, data: { resumeId: row.id, extracted: text !== null, message: extractionError } };
}

/** Seeker creates a resume in the builder (or a copy tailored to a job). */
export async function createResume(input: {
  title: string;
  content: unknown;
  tailoredForJobMatchId?: string | null;
  tailoredForApplicationId?: string | null;
  tailoredForTitle?: string | null;
}): Promise<ActionResult<{ resumeId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("That resume content isn't valid.");
  const content = parseResumeContent(input.content ?? {});
  if (!content) return fail("That resume content isn't valid.");
  const title = clean(input.title, 120);
  if (!title) return fail("Give this resume a name.");
  if (!isOptionalId(input.tailoredForJobMatchId) || !isOptionalId(input.tailoredForApplicationId)) return fail("That job is not valid.");
  const tailored = Boolean(input.tailoredForJobMatchId || input.tailoredForApplicationId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resumes")
    .insert({
      seeker_id: who.user.id,
      title,
      content: content as NonNullable<Json>,
      source: tailored ? "tailored" : "builder",
      tailored_for_job_match_id: input.tailoredForJobMatchId || null,
      tailored_for_application_id: input.tailoredForApplicationId || null,
      tailored_for_title: clean(input.tailoredForTitle, 200),
    })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not create the resume.");
  refreshSeeker();
  return { ok: true, data: { resumeId: data.id } };
}

export async function updateResume(resumeId: string, input: { title?: string; content?: unknown }): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(resumeId)) return fail("Resume not found.");
  if (!isObject(input)) return fail("Nothing to update.");
  const patch: { title?: string; content?: NonNullable<Json> } = {};
  if (input.title !== undefined) {
    const title = clean(input.title, 120);
    if (!title) return fail("Give this resume a name.");
    patch.title = title;
  }
  if (input.content !== undefined) {
    const content = parseResumeContent(input.content);
    if (!content) return fail("That resume content isn't valid.");
    patch.content = content as NonNullable<Json>;
  }
  if (!Object.keys(patch).length) return fail("Nothing to update.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("resumes").update(patch).eq("id", resumeId).select("id");
  if (error) return dbError(error);
  if (!data?.length) return fail("Resume not found.");
  refreshSeeker();
  return { ok: true };
}

export async function setPrimaryResume(resumeId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(resumeId)) return fail("Resume not found.");
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("set_primary_resume", { p_resume_id: resumeId });
  if (error) return dbError(error);
  refreshSeeker();
  return { ok: true };
}

export async function deleteResume(resumeId: string): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(resumeId)) return fail("Resume not found.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("resumes").delete().eq("id", resumeId).select("file_path");
  if (error) return dbError(error);
  if (!data?.length) return fail("Resume not found.");
  const path = data[0].file_path;
  if (path) await supabase.storage.from("resumes").remove([path]);
  refreshSeeker();
  return { ok: true };
}

/** Scores a resume with the AI provider. The score is written with the service role. */
export async function scoreResume(resumeId: string): Promise<ActionResult<{ score: number; grade: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(resumeId)) return fail("Resume not found.");
  const supabase = await createClient();
  const [{ data: resume }, { data: seeker }] = await Promise.all([
    supabase.from("resumes").select("id, resume_text, tailored_for_title").eq("id", resumeId).maybeSingle(),
    supabase.from("seeker_profiles").select("desired_title").eq("id", who.user.id).maybeSingle(),
  ]);
  if (!resume) return fail("Resume not found.");
  if (!resume.resume_text?.trim()) return fail("Add some content to this resume before scoring it.");

  const usage = await consumeAiUsage(who.user.id, "resume_score");
  if (!usage.ok) return usage;

  const resumeText = resume.resume_text;
  const result = await tryAi((ai) => ai.scoreResume({ resumeText, targetTitle: resume.tailored_for_title ?? seeker?.desired_title ?? null }));
  if (!result) return fail(AI_UNAVAILABLE);
  const score = clampScore(result.score);
  const { error } = await createAdminClient()
    .from("resumes")
    .update({ ai_score: score, ai_grade: result.grade, ai_feedback: result.feedback as Json, scored_at: new Date().toISOString() })
    .eq("id", resume.id)
    .eq("seeker_id", who.user.id);
  if (error) return dbError(error, "Could not save the score.");
  refreshSeeker();
  return { ok: true, data: { score, grade: result.grade } };
}

/** Short-lived link to the seeker's own uploaded file. */
export async function getResumeFileUrl(resumeId: string): Promise<ActionResult<{ url: string }>> {
  const who = await actor(["seeker", "staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(resumeId)) return fail("Resume not found.");
  const supabase = await createClient();
  const { data: resume } = await supabase.from("resumes").select("file_path").eq("id", resumeId).maybeSingle();
  if (!resume?.file_path) return fail("This resume has no uploaded file.");
  const { data, error } = await supabase.storage.from("resumes").createSignedUrl(resume.file_path, SIGNED_URL_SECONDS);
  if (error || !data) return fail("Could not open the file.");
  return { ok: true, data: { url: data.signedUrl } };
}

/** Staff: a first redaction pass of the seeker's primary resume, to review before saving. */
export async function draftRedactedResume(seekerId: string): Promise<ActionResult<{ draft: string }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(seekerId)) return fail("Seeker not found.");
  const supabase = await createClient();
  const [{ data: profile }, { data: seeker }] = await Promise.all([
    supabase.from("profiles").select("full_name, email, phone").eq("id", seekerId).maybeSingle(),
    supabase.from("seeker_profiles").select("resume_text, linkedin_url").eq("id", seekerId).maybeSingle(),
  ]);
  if (!profile || !seeker) return fail("Seeker not found.");
  if (!seeker.resume_text) return fail("This seeker has no resume text yet.");
  return {
    ok: true,
    data: {
      draft: redactResumeDraft(seeker.resume_text, {
        fullName: profile.full_name,
        email: profile.email,
        phone: profile.phone,
        linkedinUrl: seeker.linkedin_url,
      }),
    },
  };
}

/** Staff: save the employer-facing redacted resume (text, plus an optional redacted PDF). */
export async function saveRedactedResume(formData: FormData): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!(formData instanceof FormData)) return fail("Choose a candidate.");
  const seekerId = formData.get("seeker_id")?.toString() ?? "";
  const text = formData.get("text")?.toString().trim() ?? "";
  if (!isId(seekerId)) return fail("Choose a candidate.");
  if (!text) return fail("Redacted text is required.");
  if (text.length > 60000) return fail("The redacted text is too long.");

  const supabase = await createClient();
  let filePath: string | undefined;
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    if (!["application/pdf", "text/plain"].includes(file.type)) return fail("The redacted file must be a PDF or text file.");
    if (file.size > RESUME_MAX_BYTES) return fail("Files must be 10 MB or smaller.");
    const mime = file.type === "application/pdf" ? "application/pdf" : "text/plain";
    const bytes = new Uint8Array(await file.arrayBuffer());
    let fileText: string;
    try {
      fileText = await extractFileForReview(bytes, mime);
    } catch {
      return fail("We couldn't read that file to check it. Upload a text PDF or a text file.");
    }
    const [{ data: profile }, { data: seeker }] = await Promise.all([
      supabase.from("profiles").select("full_name, email, phone").eq("id", seekerId).maybeSingle(),
      supabase.from("seeker_profiles").select("linkedin_url").eq("id", seekerId).maybeSingle(),
    ]);
    if (!profile || !seeker) return fail("Seeker not found.");
    const identity = { fullName: profile.full_name, email: profile.email, phone: profile.phone, linkedinUrl: seeker.linkedin_url };
    if (containsIdentity(fileText, identity)) return fail("The redacted file still contains the candidate's name or contact details.");
    filePath = `${seekerId}/redacted-${randomUUID()}.${mime === "application/pdf" ? "pdf" : "txt"}`;
    const { error } = await supabase.storage.from("resumes-redacted").upload(filePath, bytes, { contentType: mime });
    if (error) return fail("Upload failed. Try again.");
  }

  const { error } = await supabase.schema("api").rpc("staff_set_redacted_resume", {
    p_seeker_id: seekerId,
    p_text: text,
    p_file_path: filePath,
  });
  if (error) {
    if (filePath) await supabase.storage.from("resumes-redacted").remove([filePath]);
    return dbError(error);
  }
  revalidatePath("/staff", "layout");
  return { ok: true };
}

/**
 * Employer: the redacted file as a data URL. A storage link would reveal the seeker's
 * account id, so prefer `getRedactedResumeFile` in `lib/actions/employer-portal.ts`.
 */
export async function getRedactedResumeUrl(reviewId: string): Promise<ActionResult<{ url: string }>> {
  const who = await actor(["client"]);
  if ("error" in who) return fail(who.error);
  if (!isId(reviewId)) return fail("Candidate not found.");
  const file = await readRedactedResumeFile(reviewId);
  if (!file.ok) return file;
  return { ok: true, data: { url: `data:${file.data.mimeType};base64,${file.data.base64}` } };
}
