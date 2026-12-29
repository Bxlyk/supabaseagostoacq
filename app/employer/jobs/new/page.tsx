import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { JobOrderForm } from "@/components/space/employer-jobs/job-order-form";
import { PageHeading } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "New job order" };

export default async function NewJobOrderPage() {
  await requireRole(["client"]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="New job order" description="A few details and Bria takes it from here." back={{ href: "/employer/jobs", label: "Job orders" }} />
      <JobOrderForm />
    </div>
  );
}
