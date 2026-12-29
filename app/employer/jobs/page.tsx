import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { loadEmployerJobOrders } from "@/lib/data/employer";
import { JobOrderList } from "@/components/space/employer-jobs/job-order-list";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError, PageHeading } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Job orders" };

export default async function EmployerJobsPage() {
  await requireRole(["client"]);
  const result = await loadEmployerJobOrders();
  const orders = result.ok ? result.data : [];
  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Job orders"
        description="Track every role Bria is filling for you."
        actions={
          <LinkButton href="/employer/jobs/new">
            <Plus /> New job order
          </LinkButton>
        }
      />
      <LoadError message={result.ok ? null : result.error} />
      {result.ok &&
        (orders.length === 0 ? (
          <EmptyState title="No job orders yet" description="Post your first role and Bria will start sourcing." action={{ label: "New job order", href: "/employer/jobs/new" }} />
        ) : (
          <JobOrderList orders={orders} />
        ))}
    </div>
  );
}
