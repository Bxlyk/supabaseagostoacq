import "server-only";
import { createClient } from "@/lib/supabase/server";
import { loadError } from "@/lib/seeker/unavailable";

export type JobBoardMatch = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  jobType: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  matchPercentage: number | null;
  qualificationTag: string | null;
  mustHaveHits: string[];
  missingKeywords: string[];
  whyQualified: string[];
  whyNotQualified: string[];
  isTransferable: boolean;
  transferableRationale: string | null;
  description: string | null;
  source: string | null;
  jobUrl: string | null;
  postedAt: string | null;
  favorited: boolean;
  hidden: boolean;
  appliedAt: string | null;
  listingStatus: string;
};

export type JobBoardData = {
  error: string | null;
  matches: JobBoardMatch[];
  lastUpdatedAt: string | null;
};

export async function loadJobBoard(): Promise<JobBoardData> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_matches")
    .select(
      "id, job_title, company, location, job_type, salary_min, salary_max, match_percentage, qualification_tag, must_have_hits, missing_keywords, why_qualified, why_not_qualified, is_transferable, transferable_rationale, description_snippet, source, job_url, posted_date, generated_at, is_favorited, is_hidden, applied_at, listing_status",
    )
    .eq("listing_status", "open")
    .order("match_percentage", { ascending: false });

  if (error) return { error: loadError(error, "Could not load your matches."), matches: [], lastUpdatedAt: null };

  const matches = (data ?? []).map((row) => ({
    id: row.id,
    title: row.job_title,
    company: row.company,
    location: row.location,
    jobType: row.job_type,
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    matchPercentage: row.match_percentage,
    qualificationTag: row.qualification_tag,
    mustHaveHits: row.must_have_hits ?? [],
    missingKeywords: row.missing_keywords ?? [],
    whyQualified: row.why_qualified ?? [],
    whyNotQualified: row.why_not_qualified ?? [],
    isTransferable: Boolean(row.is_transferable),
    transferableRationale: row.transferable_rationale,
    description: row.description_snippet,
    source: row.source,
    jobUrl: row.job_url,
    postedAt: row.posted_date ?? row.generated_at,
    favorited: Boolean(row.is_favorited),
    hidden: Boolean(row.is_hidden),
    appliedAt: row.applied_at,
    listingStatus: row.listing_status,
  }));

  const lastUpdatedAt = matches.reduce<string | null>((latest, match) => {
    if (!match.postedAt) return latest;
    if (!latest || match.postedAt > latest) return match.postedAt;
    return latest;
  }, null);

  return { error: null, matches, lastUpdatedAt };
}
