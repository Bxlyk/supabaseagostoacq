import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyName, loadPeople, personName } from "@/lib/backoffice/people";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { ReviewsTable } from "@/components/space/backoffice/reviews-table";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Employer reviews" };

export default async function StaffReviewsPage() {
  await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("candidate_reviews")
    .select("id, seeker_id, client_id, decision, created_at, reviewed_at, client_note_to_bria, job_orders(title)")
    .order("created_at", { ascending: false })
    .limit(300);
  const rows = data ?? [];
  const { people, error: peopleError } = await loadPeople(rows.flatMap((r) => [r.seeker_id, r.client_id]));
  return (
    <BackOfficePage title="Employer reviews" description="Candidates waiting on or decided by employers.">
      <LoadError message={loadError(error ?? peopleError, "Could not load reviews.")} />
      {!error &&
        (rows.length === 0 ? (
          <EmptyState title="No reviews yet" description="Submit a candidate from the pipeline to start." action={{ label: "Open pipeline", href: "/staff/pipeline" }} />
        ) : (
          <ReviewsTable
            reviews={rows.map((r) => ({
              id: r.id,
              name: personName(people, r.seeker_id),
              code: people.get(r.seeker_id)?.code ?? "",
              title: r.job_orders?.title ?? "—",
              company: companyName(people, r.client_id),
              decision: r.decision ?? "pending",
              submittedAt: r.created_at,
              reviewedAt: r.reviewed_at,
              clientNote: r.client_note_to_bria,
            }))}
          />
        ))}
    </BackOfficePage>
  );
}
