import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyOf, nameOf } from "@/lib/backoffice/people";
import { loadPipeline } from "@/lib/data/backoffice";
import { isUuid } from "@/lib/format";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { PipelineBoard } from "@/components/space/backoffice/pipeline-board";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: PageProps<"/staff/pipeline">) {
  await requireRole(["staff", "admin"]);
  const { job } = await searchParams;
  const result = await loadPipeline();
  const apps = result.ok ? result.data : [];

  return (
    <BackOfficePage
      title="Pipeline"
      description="Applicants on Agosto job orders. Drag a card to move it; hires go through Mark as hired."
      actions={
        <LinkButton href="/staff/reviews" variant="outline">
          Employer reviews
        </LinkButton>
      }
    >
      <LoadError message={result.ok ? null : result.error} />
      {result.ok &&
        (apps.length === 0 ? (
          <EmptyState title="No applicants yet" description="Applicants on Agosto job orders will show up here." action={{ label: "View job orders", href: "/staff/job-orders" }} />
        ) : (
          <PipelineBoard
            initialJob={typeof job === "string" && isUuid(job) ? job : undefined}
            cards={apps.map((a) => ({
              id: a.id,
              name: nameOf(a.candidate),
              code: a.candidate?.candidateCode ?? "",
              title: a.jobTitle,
              company: a.employer ? companyOf(a.employer) : a.company,
              jobOrderId: a.job_order_id ?? "",
              status: a.status ?? "applied",
              appliedAt: a.applied_at,
              match: a.matchPercentage,
              decision: a.review?.decision ?? null,
              hasNote: Boolean(a.staffNote),
            }))}
          />
        ))}
    </BackOfficePage>
  );
}
