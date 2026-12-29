import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { loadError } from "@/lib/seeker/unavailable";

export type PracticeSession = {
  id: string;
  roleTitle: string;
  mode: string;
  status: string;
  score: number | null;
  feedback: string | null;
  startedAt: string;
  completedAt: string | null;
  questionCount: number;
};

export type PracticeAnswer = {
  id: string;
  position: number;
  question: string;
  answer: string;
  score: number | null;
  graded: boolean;
  feedback: { feedback: string; strengths: string[]; improvements: string[] } | null;
};

export type JobOption = { value: string; label: string; title: string; company: string };

const SESSION_COLUMNS = "id, role_title, mode, status, overall_score, overall_feedback, started_at, completed_at, interview_session_answers(count)";

type SessionRow = {
  id: string;
  role_title: string;
  mode: string;
  status: string;
  overall_score: number | null;
  overall_feedback: string | null;
  started_at: string;
  completed_at: string | null;
  interview_session_answers: { count: number }[];
};

function toSession(row: SessionRow): PracticeSession {
  return {
    id: row.id,
    roleTitle: row.role_title,
    mode: row.mode,
    status: row.status,
    score: row.overall_score,
    feedback: row.overall_feedback,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    questionCount: row.interview_session_answers[0]?.count ?? 0,
  };
}

/** Matches and applications a seeker can link a tool to. Values are `match:<id>` or `app:<id>`. */
export async function loadJobOptions(): Promise<JobOption[]> {
  const supabase = await createClient();
  const [apps, matches] = await Promise.all([
    supabase.from("applications").select("id, job_title, company").not("status", "in", "(withdrawn,declined)").order("status_changed_at", { ascending: false }).limit(50),
    supabase.from("job_matches").select("id, job_title, company").eq("is_hidden", false).eq("listing_status", "open").order("match_percentage", { ascending: false }).limit(50),
  ]);
  return [
    ...(apps.data ?? []).map((a) => ({ value: `app:${a.id}`, label: `Application · ${a.job_title} at ${a.company}`, title: a.job_title, company: a.company })),
    ...(matches.data ?? []).map((m) => ({ value: `match:${m.id}`, label: `Match · ${m.job_title} at ${m.company}`, title: m.job_title, company: m.company })),
  ];
}

export async function loadPractice() {
  const supabase = await createClient();
  const [sessions, plan, jobs, usage] = await Promise.all([
    supabase.from("interview_sessions").select(SESSION_COLUMNS).order("started_at", { ascending: false }).limit(50),
    supabase.from("search_plans").select("target_title").maybeSingle(),
    loadJobOptions(),
    supabase.schema("api").rpc("my_plan_usage"),
  ]);
  const allowance = usage.data?.find((row) => row.tool === "mock_interview");
  return {
    error: loadError(sessions.error, "Could not load your practice sessions."),
    sessions: (sessions.data ?? []).map(toSession),
    targetTitle: plan.data?.target_title ?? "",
    jobs,
    remaining: allowance?.monthly_limit != null ? (allowance.remaining ?? 0) : null,
  };
}

export async function loadPracticeSession(id: string) {
  const supabase = await createClient();
  const [session, answers, past] = await Promise.all([
    supabase.from("interview_sessions").select(SESSION_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("interview_session_answers").select("id, position, question, answer, score, feedback, graded_at").eq("session_id", id).order("position"),
    supabase.from("interview_sessions").select(SESSION_COLUMNS).eq("status", "completed").neq("id", id).order("completed_at", { ascending: false }).limit(5),
  ]);
  return {
    error: loadError(session.error ?? answers.error, "Could not load this practice session."),
    session: session.data ? toSession(session.data) : null,
    answers: (answers.data ?? []).map<PracticeAnswer>((row) => ({
      id: row.id,
      position: row.position,
      question: row.question,
      answer: row.answer ?? "",
      score: row.score,
      graded: Boolean(row.graded_at),
      feedback: parseFeedback(row.feedback),
    })),
    past: (past.data ?? []).map(toSession),
  };
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function parseFeedback(value: Json | null): PracticeAnswer["feedback"] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return {
    feedback: typeof value.feedback === "string" ? value.feedback : "",
    strengths: strings(value.strengths),
    improvements: strings(value.improvements),
  };
}
