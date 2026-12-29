import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyName, loadPeople, personName } from "@/lib/backoffice/people";
import { isUuid } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { PipelineBoard } from "@/components/space/backoffice/pipeline-board";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: PageProps<"/staff/pipeline">) {
  await requireRole(["staff", "admin"]);
  const { job } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select("id, seeker_id, job_order_id, job_title, company, status, applied_at, job_match_id, job_orders(client_id, title)")
    .not("job_order_id", "is", null)
    .order("status_changed_at", { ascending: false })
    .limit(300);
  const apps = data ?? [];
  const ids = apps.map((a) => a.id);
  const matchIds = apps.flatMap((a) => (a.job_match_id ? [a.job_match_id] : []));
  const [{ people, error: peopleError }, reviews, notes, matches] = await Promise.all([
    loadPeople(apps.flatMap((a) => [a.seeker_id, a.job_orders?.client_id])),
    supabase.from("candidate_reviews").select("application_id, decision").in("application_id", ids),
    supabase.from("application_staff_notes").select("application_id, notes").in("application_id", ids),
    supabase.from("job_matches").select("id, match_percentage").in("id", matchIds),
  ]);
  const decision = new Map((reviews.data ?? []).map((r) => [r.application_id, r.decision]));
  const noted = new Set((notes.data ?? []).filter((n) => n.notes).map((n) => n.application_id));
  const match = new Map((matches.data ?? []).map((m) => [m.id, m.match_percentage]));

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
      <LoadError message={loadError(error ?? peopleError ?? reviews.error ?? notes.error ?? matches.error, "Could not load the pipeline.")} />
      {!error &&
        (apps.length === 0 ? (
          <EmptyState title="No applicants yet" description="Applicants on Agosto job orders will show up here." action={{ label: "View job orders", href: "/staff/job-orders" }} />
        ) : (
          <PipelineBoard
            initialJob={typeof job === "string" && isUuid(job) ? job : undefined}
            cards={apps.map((a) => ({
              id: a.id,
              name: personName(people, a.seeker_id),
              code: people.get(a.seeker_id)?.code ?? "",
              title: a.job_orders?.title ?? a.job_title,
              company: a.job_orders ? companyName(people, a.job_orders.client_id) : a.company,
              jobOrderId: a.job_order_id ?? "",
              status: a.status ?? "applied",
              appliedAt: a.applied_at,
              match: a.job_match_id ? (match.get(a.job_match_id) ?? null) : null,
              decision: decision.get(a.id) ?? null,
              hasNote: noted.has(a.id),
            }))}
          />
        ))}
    </BackOfficePage>
  );
}
