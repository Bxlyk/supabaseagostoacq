import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/app-shell/page-header";

export const metadata: Metadata = { title: "Candidates to review" };

export default async function EmployerCandidatesPage() {
  const supabase = await createClient();
  // Anonymized by the database: candidate code, match and skills only. No names or contact details.
  const { data: queue, error } = await supabase.schema("api").rpc("employer_review_queue");

  return (
    <>
      <PageHeader
        title="Candidates to review"
        description="Candidates are shown by code. Bria shares contact details once you decide to interview."
      />

      {error && <p className="text-sm text-destructive">Could not load candidates. Try again shortly.</p>}

      {!error && (queue ?? []).length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          No candidates yet. Bria will send them here as soon as they are ready.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {(queue ?? []).map((c) => (
          <article key={c.review_id} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="num text-lg font-semibold">{c.candidate_code}</span>
                <span className="text-sm text-muted-foreground">{c.job_title}</span>
              </div>
              {c.match_percentage != null && (
                <span className="num rounded-full bg-mint/10 px-3 py-1 text-sm font-medium text-mint">
                  {c.match_percentage}% match
                </span>
              )}
            </div>
            {c.recruiter_note && <p className="text-sm">{c.recruiter_note}</p>}
            {(c.matching_skills ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {c.matching_skills.map((s) => (
                  <Badge key={s} variant="outline">{s}</Badge>
                ))}
              </div>
            )}
            <span className="num text-xs text-muted-foreground uppercase">
              {c.decision === "pending" ? "Awaiting your decision" : `Decision: ${c.decision}`}
            </span>
          </article>
        ))}
      </div>
    </>
  );
}
