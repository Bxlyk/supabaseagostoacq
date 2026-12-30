import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ensureSearchPlan } from "@/lib/actions/seeker-tools";
import { zonedParts } from "@/lib/backoffice/time";

export type ChecklistItem = {
  key: string;
  label: string;
  done: boolean;
};

export type HomeMatch = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  matchPercentage: number | null;
  qualificationTag: string | null;
};

export type HomeInterview = {
  id: string;
  applicationId: string;
  scheduledAt: string;
  jobTitle: string;
  company: string;
};

export type SeekerHomeData = {
  firstName: string | null;
  greeting: string;
  planError: string | null;
  targetTitle: string | null;
  stage: string;
  stageIndex: number;
  checklist: ChecklistItem[];
  applied: number;
  reviewing: number;
  interviews: number;
  resumeScore: number | null;
  weeklyApplied: number;
  weeklyGoal: number;
  matches: HomeMatch[];
  nextInterview: HomeInterview | null;
};

const STAGES = ["target", "resume", "applying", "interview", "offer"] as const;

export async function loadSeekerHome(fullName: string | null): Promise<SeekerHomeData> {
  const ensured = await ensureSearchPlan();
  const supabase = await createClient();
  const hour = zonedParts(new Date()).hour;
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = fullName?.split(" ")[0] ?? null;

  const [plan, progress, applications, matches, interview] = await Promise.all([
    supabase.from("search_plans").select("target_title, stage, checklist").maybeSingle(),
    supabase.schema("api").rpc("my_search_progress"),
    supabase.from("applications").select("status, applied_at"),
    supabase
      .from("job_matches")
      .select("id, job_title, company, location, match_percentage, qualification_tag")
      .eq("is_hidden", false)
      .eq("listing_status", "open")
      .order("match_percentage", { ascending: false })
      .limit(3),
    supabase
      .from("interviews")
      .select("id, scheduled_at, application_id")
      .eq("status", "scheduled")
      .gte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  const counts = { applied: 0, reviewing: 0, interviews: 0 };
  const weekAgo = Date.now() - 7 * 86_400_000;
  let weeklyApplied = 0;
  for (const row of applications.data ?? []) {
    if (row.status === "applied") counts.applied += 1;
    if (row.status === "reviewing") counts.reviewing += 1;
    if (row.status === "interview") counts.interviews += 1;
    if (row.applied_at && Date.parse(row.applied_at) >= weekAgo) weeklyApplied += 1;
  }

  const progressRow = progress.data?.[0];
  const stage = plan.data?.stage ?? progressRow?.stage ?? "target";
  const stageIndex = Math.max(0, STAGES.indexOf(stage === "hired" ? "offer" : (stage as (typeof STAGES)[number])));

  let nextInterview: HomeInterview | null = null;
  if (interview.data) {
    const { data: application } = await supabase
      .from("applications")
      .select("job_title, company")
      .eq("id", interview.data.application_id)
      .maybeSingle();
    nextInterview = {
      id: interview.data.id,
      applicationId: interview.data.application_id,
      scheduledAt: interview.data.scheduled_at,
      jobTitle: application?.job_title ?? "Interview",
      company: application?.company ?? "",
    };
  }

  return {
    firstName,
    greeting,
    planError: ensured.ok ? (plan.error ? "Could not load your search plan." : null) : ensured.error,
    targetTitle: plan.data?.target_title ?? null,
    stage,
    stageIndex: stageIndex + 1,
    checklist: parseChecklist(plan.data?.checklist),
    applied: progressRow?.applications ?? counts.applied,
    reviewing: counts.reviewing,
    interviews: progressRow?.interviews_upcoming ?? counts.interviews,
    resumeScore: progressRow?.primary_resume_score ?? null,
    weeklyApplied,
    weeklyGoal: 5,
    matches: (matches.data ?? []).map((m) => ({
      id: m.id,
      title: m.job_title,
      company: m.company,
      location: m.location,
      matchPercentage: m.match_percentage,
      qualificationTag: m.qualification_tag,
    })),
    nextInterview,
  };
}

function parseChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const row = item as { key?: unknown; label?: unknown; done?: unknown };
    if (typeof row.key !== "string" || typeof row.label !== "string") return [];
    return [{ key: row.key, label: row.label, done: Boolean(row.done) }];
  });
}
