"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isId, isNumberIn, isObject, isOptionalId, text } from "@/lib/actions/validate";
import { clampScore, tryAi } from "@/lib/ai/safe";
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
  if (!isId(assessmentId)) return fail("Assessment not found.");
  if (!isObject(answers)) return fail("Those answers are not valid.");
  const entries = Object.entries(answers);
  if (entries.length > 50) return fail("Too many answers.");
  const clean: Record<string, number | string | null> = {};
  for (const [questionId, value] of entries) {
    if (!isId(questionId)) return fail("Those answers are not valid.");
    if (value === null || (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 10)) clean[questionId] = value;
    else if (typeof value === "string") {
      if (value.length > 5000) return fail("Written answers can be up to 5,000 characters.");
      clean[questionId] = value;
    }
    else return fail("Those answers are not valid.");
  }
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("save_assessment_responses", {
    p_assessment_id: assessmentId,
    p_responses: clean as Json,
  });
  if (error) return dbError(error, "Could not save your answers.");
  return { ok: true };
}

/** Submits an attempt. Multiple choice is scored in the database; written answers are graded here. */
export async function submitAssessment(assessmentId: string): Promise<ActionResult<{ score: number | null }>> {
  const who = await actor(["seeker"]);
  if ("error" in who) return fail(who.error);
  if (!isId(assessmentId)) return fail("Assessment not found.");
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

  const grades: Record<string, { points: number; feedback: string }> = {};
  const notes: string[] = [];
  for (const a of answers) {
    const result = await tryAi((ai) => ai.gradeOpenAnswer({ prompt: a.prompt, answer: a.answer ?? "", rubric: a.rubric }));
    if (!result) return { ok: false };
    grades[a.question_id] = {
      points: Math.round((clampScore(result.score) / 100) * a.points),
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
  if (!isId(assessmentId)) return fail("Assessment not found.");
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
  if (!isObject(input) || !isAssessmentType(input.type)) return fail("Pick an assessment.");
  if (!isOptionalId(input.questionId)) return fail("Question not found.");
  if (input.kind !== "multiple_choice" && input.kind !== "open") return fail("Pick multiple choice or written.");
  const prompt = text(input.prompt, 2000);
  if (!prompt || prompt.length < 5) return fail("Write the question.");
  if (!Number.isInteger(input.points) || !isNumberIn(input.points, 1, 10)) return fail("Points must be 1 to 10.");
  if (!Number.isInteger(input.position) || !isNumberIn(input.position, 0, 1000)) return fail("Pick a position.");
  if (typeof input.isActive !== "boolean") return fail("Choose whether the question is active.");
  const multiple = input.kind === "multiple_choice";
  const raw = multiple && Array.isArray(input.choices) ? input.choices.map((c) => text(c, 500)) : [];
  const choices = raw.filter((c): c is string => c !== null);
  let correct: number | undefined;
  if (multiple) {
    if (choices.length < 2 || choices.length > 6) return fail("Give 2 to 6 answer choices.");
    const picked = input.correctChoice;
    if (picked == null || !Number.isInteger(picked) || !raw[picked]) return fail("Mark the correct answer.");
    correct = raw.slice(0, picked).filter((c) => c !== null).length;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.schema("api").rpc("staff_save_assessment_question", {
    p_question_id: input.questionId || undefined,
    p_type: input.type,
    p_position: input.position,
    p_kind: input.kind,
    p_prompt: prompt,
    p_choices: choices,
    p_correct_choice: correct,
    p_rubric: text(input.rubric, 2000) ?? undefined,
    p_points: input.points,
    p_is_active: input.isActive,
  });
  if (error || !data) return dbError(error, "Could not save the question.");
  revalidatePath("/staff", "layout");
  return { ok: true, data: { questionId: data } };
}
