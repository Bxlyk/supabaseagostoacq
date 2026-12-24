"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { getAiProvider } from "@/lib/ai";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

const ASSESSMENT_TYPES = ["skills", "problem_solving", "critical_thinking"] as const;
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];

function isAssessmentType(value: string): value is AssessmentType {
  return (ASSESSMENT_TYPES as readonly string[]).includes(value);
}

function refreshAssessments() {
  revalidatePath("/app", "layout");
}

/** Seeker starts an assessment (or resumes the open attempt of that type). */
export async function startAssessment(type: string): Promise<ActionResult<{ assessmentId: string }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isAssessmentType(type)) return fail("Pick an assessment.");
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("start_assessment", { p_type: type });
  if (error || !data) return dbError(error, "Could not start the assessment.");
  refreshAssessments();
  return { ok: true, data: { assessmentId: data } };
}

/** Saves answers: `{ [questionId]: choiceIndex | "written answer" | null }`. */
export async function saveAssessmentAnswers(assessmentId: string, answers: Record<string, number | string | null>): Promise<ActionResult> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("save_assessment_responses", {
    p_assessment_id: assessmentId,
    p_responses: answers as Json,
  });
  if (error) return dbError(error, "Could not save your answers.");
  return { ok: true };
}

/** Submits an attempt. Multiple choice is scored in the database; written answers are graded here. */
export async function submitAssessment(assessmentId: string): Promise<ActionResult<{ score: number | null }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  const supabase = await createClient();
  const { data: status, error } = await supabase.schema("api").rpc("submit_assessment", { p_assessment_id: assessmentId });
  if (error || !status) return dbError(error, "Could not submit the assessment.");

  let score: number | null = null;
  if (status === "submitted") {
    const graded = await gradeOpenAnswers(assessmentId);
    if (!graded.ok) {
      refreshAssessments();
      return { ok: true, data: { score: null } };
    }
    score = graded.score;
  } else {
    const { data } = await supabase.from("assessments").select("score").eq("id", assessmentId).maybeSingle();
    score = data?.score ?? null;
  }
  refreshAssessments();
  return { ok: true, data: { score } };
}

/** Grades written answers with the AI provider and records them with the service role. */
async function gradeOpenAnswers(assessmentId: string): Promise<{ ok: true; score: number } | { ok: false }> {
  const admin = createAdminClient();
  const { data: answers, error } = await admin.schema("api").rpc("server_assessment_open_answers", { p_assessment_id: assessmentId });
  if (error || !answers) return { ok: false };

  const ai = getAiProvider();
  const grades: Record<string, { points: number; feedback: string }> = {};
  const notes: string[] = [];
  for (const a of answers) {
    const result = await ai.gradeOpenAnswer({ prompt: a.prompt, answer: a.answer ?? "", rubric: a.rubric });
    grades[a.question_id] = {
      points: Math.round((result.score / 100) * a.points),
      feedback: [result.feedback, ...result.improvements].join(" "),
    };
    notes.push(...result.strengths);
  }
  const summary = notes.length ? `Strengths: ${[...new Set(notes)].join(" ")}` : "Keep answers specific, with an example and a result.";
  const { data: score, error: recordError } = await admin.schema("api").rpc("server_record_assessment_grades", {
    p_assessment_id: assessmentId,
    p_grades: grades as Json,
    p_feedback: summary,
  });
  if (recordError || score == null) return { ok: false };
  return { ok: true, score };
}

/** Staff: re-run grading for an attempt stuck in `submitted` (for example after a provider outage). */
export async function regradeAssessment(assessmentId: string): Promise<ActionResult<{ score: number }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  const graded = await gradeOpenAnswers(assessmentId);
  if (!graded.ok) return fail("This assessment is not waiting for grading, or grading failed.");
  revalidatePath("/staff", "layout");
  return { ok: true, data: { score: graded.score } };
}

export type AssessmentQuestionInput = {
  questionId?: string | null;
  type: string;
  position: number;
  kind: "multiple_choice" | "open";
  prompt: string;
  choices?: string[];
  correctChoice?: number | null;
  rubric?: string | null;
  points: number;
  isActive: boolean;
};

/** Staff: add or edit a question in the bank. */
export async function saveAssessmentQuestion(input: AssessmentQuestionInput): Promise<ActionResult<{ questionId: string }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isAssessmentType(input.type)) return fail("Pick an assessment.");
  const prompt = input.prompt.trim();
  if (prompt.length < 5) return fail("Write the question.");
  const choices = input.kind === "multiple_choice" ? (input.choices ?? []).map((c) => c.trim()).filter(Boolean) : [];
  if (input.kind === "multiple_choice" && (choices.length < 2 || choices.length > 6)) return fail("Give 2 to 6 answer choices.");
  if (input.kind === "multiple_choice" && (input.correctChoice == null || input.correctChoice < 0 || input.correctChoice >= choices.length)) {
    return fail("Mark the correct answer.");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("staff_save_assessment_question", {
    p_question_id: input.questionId ?? undefined,
    p_type: input.type,
    p_position: Math.round(input.position),
    p_kind: input.kind,
    p_prompt: prompt,
    p_choices: choices,
    p_correct_choice: input.kind === "multiple_choice" ? (input.correctChoice ?? undefined) : undefined,
    p_rubric: input.rubric?.trim() || undefined,
    p_points: Math.round(input.points),
    p_is_active: input.isActive,
  });
  if (error || !data) return dbError(error, "Could not save the question.");
  revalidatePath("/staff", "layout");
  return { ok: true, data: { questionId: data } };
}
