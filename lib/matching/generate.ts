import "server-only";
import { getAiProvider } from "@/lib/ai";
import type { JobForMatching, JobMatch, SeekerForMatching } from "@/lib/ai/types";
import type { OutsideJob } from "@/lib/jobs";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TablesInsert } from "@/lib/supabase/database.types";

/** Matches below this are not written, so the board stays relevant. */
export const MIN_MATCH_PERCENTAGE = 40;
const LISTED_STATUSES = ["sourcing", "interviewing"];
const MAX_SEEKERS_PER_JOB_ORDER = 500;
const SNIPPET_LENGTH = 280;

type Admin = ReturnType<typeof createAdminClient>;
type MatchInsert = TablesInsert<"job_matches">;

type SeekerContext = { seekerId: string; resumeId: string | null; seeker: SeekerForMatching };

type JobOrderRow = {
  id: string;
  client_id: string;
  title: string;
  description: string | null;
  requirements: string | null;
  required_skills: string[];
  location: string | null;
  job_type: string | null;
  pay_min: number | null;
  pay_max: number | null;
};

const JOB_ORDER_COLUMNS = "id, client_id, title, description, requirements, required_skills, location, job_type, pay_min, pay_max";

function snippet(text: string | null): string | null {
  const clean = text?.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  return clean.length > SNIPPET_LENGTH ? `${clean.slice(0, SNIPPET_LENGTH - 1)}…` : clean;
}

function matchColumns(match: JobMatch) {
  return {
    match_percentage: match.matchPercentage,
    qualification_tag: match.qualificationTag,
    why_qualified: match.whyQualified,
    why_not_qualified: match.whyNotQualified,
    must_have_hits: match.mustHaveHits,
    missing_keywords: match.missingKeywords,
    is_transferable: match.isTransferable,
    transferable_rationale: match.transferableRationale,
    generated_at: new Date().toISOString(),
  };
}

function jobOrderForMatching(job: JobOrderRow): JobForMatching {
  return {
    title: job.title,
    description: job.description,
    requirements: job.requirements,
    requiredSkills: job.required_skills,
    location: job.location,
    jobType: job.job_type,
  };
}

async function loadSeekers(admin: Admin, seekerIds: string[] | null): Promise<SeekerContext[]> {
  let query = admin
    .from("seeker_profiles")
    .select("id, skills, desired_title, experience_years, resume_text")
    .eq("onboarding_complete", true)
    .limit(MAX_SEEKERS_PER_JOB_ORDER);
  if (seekerIds) query = query.in("id", seekerIds);
  const { data: seekers, error } = await query;
  if (error) throw error;
  if (!seekers?.length) return [];

  const { data: primaries, error: resumeError } = await admin
    .from("resumes")
    .select("id, seeker_id")
    .eq("is_primary", true)
    .in("seeker_id", seekers.map((s) => s.id));
  if (resumeError) throw resumeError;
  const primaryBySeeker = new Map((primaries ?? []).map((r) => [r.seeker_id, r.id]));

  return seekers.map((s) => ({
    seekerId: s.id,
    resumeId: primaryBySeeker.get(s.id) ?? null,
    seeker: {
      resumeText: s.resume_text ?? "",
      skills: s.skills ?? [],
      desiredTitle: s.desired_title,
      experienceYears: s.experience_years,
    },
  }));
}

async function companyNames(admin: Admin, clientIds: string[]): Promise<Map<string, string>> {
  if (!clientIds.length) return new Map();
  const { data, error } = await admin.from("client_profiles").select("id, company_name").in("id", clientIds);
  if (error) throw error;
  return new Map((data ?? []).map((c) => [c.id, c.company_name?.trim() || "Agosto client"]));
}

async function buildAgostoRows(admin: Admin, seekers: SeekerContext[], jobs: JobOrderRow[]): Promise<MatchInsert[]> {
  const companies = await companyNames(admin, [...new Set(jobs.map((j) => j.client_id))]);
  const ai = getAiProvider();
  const rows: MatchInsert[] = [];
  for (const job of jobs) {
    const forMatching = jobOrderForMatching(job);
    for (const s of seekers) {
      const match = await ai.matchJob({ seeker: s.seeker, job: forMatching });
      if (match.matchPercentage < MIN_MATCH_PERCENTAGE) continue;
      rows.push({
        seeker_id: s.seekerId,
        job_order_id: job.id,
        source: "agosto",
        resume_id: s.resumeId,
        job_title: job.title,
        company: companies.get(job.client_id) ?? "Agosto client",
        location: job.location,
        job_type: job.job_type,
        salary_min: job.pay_min,
        salary_max: job.pay_max,
        description_snippet: snippet(job.description),
        ...matchColumns(match),
      });
    }
  }
  return rows;
}

/** Upserts on (seeker, job order); favorite / hide / applied are never touched. */
async function upsertAgostoRows(admin: Admin, rows: MatchInsert[]): Promise<number> {
  if (!rows.length) return 0;
  const { error } = await admin.from("job_matches").upsert(rows, { onConflict: "seeker_id,job_order_id" });
  if (error) throw error;
  return rows.length;
}

/** Re-scores one seeker against every listed Agosto job order. Returns the number of matches written. */
export async function generateMatchesForSeeker(seekerId: string): Promise<number> {
  const admin = createAdminClient();
  const seekers = await loadSeekers(admin, [seekerId]);
  if (!seekers.length) return 0;
  const { data: jobs, error } = await admin.from("job_orders").select(JOB_ORDER_COLUMNS).in("status", LISTED_STATUSES);
  if (error) throw error;
  return upsertAgostoRows(admin, await buildAgostoRows(admin, seekers, jobs ?? []));
}

/** Scores every onboarded seeker against one job order (run when staff open it for sourcing). */
export async function generateMatchesForJobOrder(jobOrderId: string): Promise<number> {
  const admin = createAdminClient();
  const { data: job, error } = await admin
    .from("job_orders")
    .select(JOB_ORDER_COLUMNS)
    .eq("id", jobOrderId)
    .in("status", LISTED_STATUSES)
    .maybeSingle();
  if (error) throw error;
  if (!job) return 0;
  const seekers = await loadSeekers(admin, null);
  return upsertAgostoRows(admin, await buildAgostoRows(admin, seekers, [job]));
}

/** Scores outside listings for one seeker without saving them. */
export async function scoreOutsideJobs(seekerId: string, jobs: OutsideJob[]): Promise<Array<{ job: OutsideJob; match: JobMatch }>> {
  const admin = createAdminClient();
  const [ctx] = await loadSeekers(admin, [seekerId]);
  const seeker: SeekerForMatching = ctx?.seeker ?? { resumeText: "", skills: [], desiredTitle: null, experienceYears: null };
  const ai = getAiProvider();
  return Promise.all(
    jobs.map(async (job) => ({
      job,
      match: await ai.matchJob({
        seeker,
        job: { title: job.title, description: job.description, requirements: null, requiredSkills: [], location: job.location, jobType: job.jobType },
      }),
    })),
  );
}

/** Saves an outside listing to the seeker's board (upsert on the provider's id). Returns the match id. */
export async function saveOutsideMatch(seekerId: string, job: OutsideJob): Promise<string> {
  const admin = createAdminClient();
  const [scored] = await scoreOutsideJobs(seekerId, [job]);
  const { data: primary } = await admin.from("resumes").select("id").eq("seeker_id", seekerId).eq("is_primary", true).maybeSingle();
  const { data, error } = await admin
    .from("job_matches")
    .upsert(
      {
        seeker_id: seekerId,
        source: "external",
        external_id: job.externalId,
        resume_id: primary?.id ?? null,
        job_title: job.title,
        company: job.company,
        location: job.location,
        job_type: job.jobType,
        job_url: job.url,
        salary_min: job.salaryMin,
        salary_max: job.salaryMax,
        posted_date: job.postedDate,
        description_snippet: snippet(job.description),
        ...matchColumns(scored.match),
      },
      { onConflict: "seeker_id,source,external_id" },
    )
    .select("id")
    .single();
  if (error || !data) throw error ?? new Error("Could not save the listing.");
  return data.id;
}
