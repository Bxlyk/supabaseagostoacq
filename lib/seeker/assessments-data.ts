import "server-only";
import { RETAKE_DAYS } from "@/lib/assessments";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

export type AssessmentAttempt = {
  id: string;
  type: string;
  status: string;
  score: number | null;
  points: number | null;
  maxPoints: number | null;
  feedback: string | null;
  startedAt: string;
  submittedAt: string | null;
  retakeAt: string | null;
};

export type AssessmentQuestion = {
  id: string;
  kind: string;
  prompt: string;
  choices: string[];
  points: number;
  answer: number | string | null;
  result: { points: number; maxPoints: number; feedback: string | null } | null;
};

const COLUMNS = "id, type, status, score, points, max_points, ai_feedback, started_at, submitted_at";

type Row = {
  id: string;
  type: string;
  status: string;
  score: number | null;
  points: number | null;
  max_points: number | null;
  ai_feedback: string | null;
  started_at: string;
  submitted_at: string | null;
};

function toAttempt(row: Row): AssessmentAttempt {
  const retake = row.submitted_at ? Date.parse(row.submitted_at) + RETAKE_DAYS * 86_400_000 : null;
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    score: row.score,
    points: row.points,
    maxPoints: row.max_points,
    feedback: row.ai_feedback,
    startedAt: row.started_at,
    submittedAt: row.submitted_at,
    retakeAt: retake && retake > Date.now() ? new Date(retake).toISOString() : null,
  };
}

export async function loadAssessments() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("assessments").select(COLUMNS).order("started_at", { ascending: false }).limit(100);
  return { error: loadError(error, "Could not load your assessments."), attempts: (data ?? []).map(toAttempt) };
}

export async function loadAssessment(id: string) {
  const supabase = await createClient();
  const [attempt, questions] = await Promise.all([
    supabase.from("assessments").select(`${COLUMNS}, question_results`).eq("id", id).maybeSingle(),
    supabase.schema("api").rpc("assessment_questions", { p_assessment_id: id }),
  ]);
  const results = asObject(attempt.data?.question_results ?? null);
  return {
    error: loadError(attempt.error ?? questions.error, "Could not load this assessment."),
    attempt: attempt.data ? toAttempt(attempt.data) : null,
    questions: (questions.data ?? []).map<AssessmentQuestion>((q) => {
      const r = asObject(results[q.question_id] ?? null);
      return {
        id: q.question_id,
        kind: q.kind,
        prompt: q.prompt,
        choices: q.choices ?? [],
        points: q.points,
        answer: typeof q.answer === "number" || typeof q.answer === "string" ? q.answer : null,
        result:
          typeof r.points === "number"
            ? { points: r.points, maxPoints: typeof r.max_points === "number" ? r.max_points : q.points, feedback: typeof r.feedback === "string" && r.feedback ? r.feedback : null }
            : null,
      };
    }),
  };
}

function asObject(value: Json | null): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
