import "server-only";
import { RETAKE_DAYS } from "@/lib/assessments";
import { loadAssessment as readAssessment, loadAssessments as readAssessments } from "@/lib/data/seeker";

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
  const result = await readAssessments();
  if (!result.ok) return { error: result.error, attempts: [] };
  const attempts = result.data.flatMap((t) => [...(t.open ? [t.open] : []), ...t.attempts]).sort((a, b) => b.started_at.localeCompare(a.started_at));
  return { error: null, attempts: attempts.map(toAttempt) };
}

export async function loadAssessment(id: string) {
  const result = await readAssessment(id);
  if (!result.ok) return { error: result.error === "Assessment not found." ? null : result.error, attempt: null, questions: [] };
  return {
    error: null,
    attempt: toAttempt(result.data.assessment),
    questions: result.data.questions.map<AssessmentQuestion>((q) => ({
      id: q.question_id,
      kind: q.kind,
      prompt: q.prompt,
      choices: q.choices ?? [],
      points: q.points,
      answer: typeof q.answer === "number" || typeof q.answer === "string" ? q.answer : null,
      result: q.result && { ...q.result, feedback: q.result.feedback || null },
    })),
  };
}
