import type { Database } from "@/lib/supabase/database.types";

type ApiFunctions = Database["api"]["Functions"];
export type ApiRow<K extends keyof ApiFunctions> = ApiFunctions[K]["Returns"] extends (infer R)[] ? R : never;

export type EmployerDashboard = ApiRow<"employer_dashboard">;
export type EmployerJobOrder = ApiRow<"employer_job_orders">;
export type EmployerPlacement = ApiRow<"employer_placements">;
export type EmployerInterview = ApiRow<"employer_interviews">;
export type EmployerCandidate = ApiRow<"employer_next_candidate">;
export type EmployerReview = ApiRow<"employer_review_queue">;
export type EmployerTimesheet = ApiRow<"employer_timesheets">;

export function splitInterviews(rows: EmployerInterview[], now = Date.now()) {
  const events = rows.map((i) => ({
    id: i.interview_id,
    code: i.candidate_code,
    title: i.job_title,
    format: i.format,
    at: i.scheduled_at,
    minutes: i.duration_minutes,
    place: i.location_or_link,
    status: i.status,
  }));
  const isUpcoming = (e: (typeof events)[number]) => e.status === "scheduled" && new Date(e.at).getTime() >= now;
  return { upcoming: events.filter(isUpcoming), past: events.filter((e) => !isUpcoming(e)).reverse() };
}
