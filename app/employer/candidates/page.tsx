import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { formatDate, isUuid } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { CandidateReview } from "@/components/space/employer-candidates/candidate-review";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError, PageHeading, Panel, StatusBadge, SubNav } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Candidates to review" };

export default async function EmployerCandidatesPage({ searchParams }: PageProps<"/employer/candidates">) {
  await requireRole(["client"]);
  const { job } = await searchParams;
  const jobId = typeof job === "string" && isUuid(job) ? job : undefined;
  const supabase = await createClient();
  const api = supabase.schema("api");
  // Anonymized by the database: candidate code, match and skills only. No names or contact details.
  const [next, queue] = await Promise.all([api.rpc("employer_next_candidate", jobId ? { p_job_order_id: jobId } : {}), api.rpc("employer_review_queue")]);
  const candidate = next.data?.[0];
  const rows = queue.data ?? [];
  const jobs = [...new Map(rows.filter((r) => r.decision === "pending" || r.job_order_id === jobId).map((r) => [r.job_order_id, r.job_title])).entries()];
  const decided = rows
    .filter((r) => r.decision !== "pending" && (!jobId || r.job_order_id === jobId))
    .sort((a, b) => (b.reviewed_at ?? "").localeCompare(a.reviewed_at ?? ""))
    .slice(0, 10);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Candidates to review" description="One candidate at a time, shown by code only. Bria arranges every interview."
        actions={
          <LinkButton href="/employer/interviews" variant="outline">
            Interviews
          </LinkButton>
        }
      />
      <LoadError message={loadError(next.error ?? queue.error, "Could not load candidates.")} />
      {(jobs.length > 1 || jobId) && (
        <SubNav
          current={jobId ? `/employer/candidates?job=${jobId}` : "/employer/candidates"}
          items={[{ href: "/employer/candidates", label: "All roles" }, ...jobs.map(([id, title]) => ({ href: `/employer/candidates?job=${id}`, label: title }))]}
        />
      )}
      {candidate ? (
        <CandidateReview key={candidate.review_id} candidate={candidate} />
      ) : (
        !next.error && (
          <EmptyState
            title="You're all caught up"
            description="Bria will send new candidates here as soon as they're ready."
            action={{ label: "View job orders", href: "/employer/jobs" }}
          />
        )
      )}
      {decided.length > 0 && (
        <Panel title="Recent decisions">
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {decided.map((r) => (
              <li key={r.review_id} className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="num text-sm font-semibold">{r.candidate_code}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {r.job_title} · {formatDate(r.reviewed_at)}
                  </p>
                </div>
                <StatusBadge status={r.decision} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
