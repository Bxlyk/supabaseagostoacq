import "server-only";
import { loadMockInterview, loadMockInterviews } from "@/lib/data/seeker";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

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

type SessionRow = {
  id: string;
  role_title: string;
  mode: string;
  status: string;
  overall_score: number | null;
  overall_feedback: string | null;
  started_at: string;
  completed_at: string | null;
  questionCount: number;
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
    questionCount: row.questionCount,
  };
}

type JobRow = { id: string; job_title: string; company: string };

/** Matches and applications a seeker can link a tool to. Values are `match:<id>` or `app:<id>`. */
export function toJobOptions(apps: JobRow[], matches: JobRow[]): JobOption[] {
  return [
    ...apps.map((a) => ({ value: `app:${a.id}`, label: `Application · ${a.job_title} at ${a.company}`, title: a.job_title, company: a.company })),
    ...matches.map((m) => ({ value: `match:${m.id}`, label: `Match · ${m.job_title} at ${m.company}`, title: m.job_title, company: m.company })),
  ];
}

async function loadJobOptions(): Promise<JobOption[]> {
  const supabase = await createClient();
  const [apps, matches] = await Promise.all([
    supabase.from("applications").select("id, job_title, company").not("status", "in", "(withdrawn,declined)").order("status_changed_at", { ascending: false }).limit(50),
    supabase.from("job_matches").select("id, job_title, company").eq("is_hidden", false).eq("listing_status", "open").order("match_percentage", { ascending: false }).limit(50),
  ]);
  return toJobOptions(apps.data ?? [], matches.data ?? []);
}

export async function loadPractice() {
  const supabase = await createClient();
  const [hub, plan, jobs] = await Promise.all([loadMockInterviews(), supabase.from("search_plans").select("target_title").maybeSingle(), loadJobOptions()]);
  const allowance = hub.ok ? hub.data.usage : null;
  const sessions = hub.ok ? [...hub.data.inProgress, ...hub.data.past].sort((a, b) => b.started_at.localeCompare(a.started_at)) : [];
  return {
    error: hub.ok ? null : hub.error,
    sessions: sessions.map(toSession),
    targetTitle: plan.data?.target_title ?? "",
    jobs,
    remaining: allowance?.monthly_limit != null ? (allowance.remaining ?? 0) : null,
  };
}

export async function loadPracticeSession(id: string) {
  const [detail, hub] = await Promise.all([loadMockInterview(id), loadMockInterviews()]);
  if (!detail.ok) {
    return { error: detail.error === "Practice session not found." ? null : detail.error, session: null, answers: [], past: [] };
  }
  const { session, answers } = detail.data;
  return {
    error: null,
    session: toSession({ ...session, questionCount: answers.length }),
    answers: answers.map<PracticeAnswer>((row) => ({
      id: row.id,
      position: row.position,
      question: row.question,
      answer: row.answer ?? "",
      score: row.score,
      graded: Boolean(row.graded_at),
      feedback: parseFeedback(row.feedback),
    })),
    past: (hub.ok ? hub.data.past : []).filter((p) => p.id !== id).slice(0, 5).map(toSession),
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
