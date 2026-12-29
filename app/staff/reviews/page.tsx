import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyOf, nameOf } from "@/lib/backoffice/people";
import { loadReviews } from "@/lib/data/backoffice";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { ReviewsTable } from "@/components/space/backoffice/reviews-table";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Employer reviews" };

export default async function StaffReviewsPage() {
  await requireRole(["staff", "admin"]);
  const result = await loadReviews();
  const rows = result.ok ? result.data : [];
  return (
    <BackOfficePage title="Employer reviews" description="Candidates waiting on or decided by employers.">
      <LoadError message={result.ok ? null : result.error} />
      {result.ok &&
        (rows.length === 0 ? (
          <EmptyState title="No reviews yet" description="Submit a candidate from the pipeline to start." action={{ label: "Open pipeline", href: "/staff/pipeline" }} />
        ) : (
          <ReviewsTable
            reviews={rows.map((r) => ({
              id: r.id,
              name: nameOf(r.candidate),
              code: r.candidate?.candidateCode ?? "",
              title: r.jobTitle ?? "—",
              company: companyOf(r.employer),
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
