import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { loadEmployerJobOrder } from "@/lib/data/employer";
import { JobOrderForm } from "@/components/space/employer-jobs/job-order-form";
import { LoadError, PageHeading } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Edit job order" };

export default async function EditJobOrderPage({ params }: PageProps<"/employer/jobs/[id]/edit">) {
  await requireRole(["client"]);
  const { id } = await params;
  const result = await loadEmployerJobOrder(id);
  if (!result.ok) {
    if (result.error === "Job order not found.") notFound();
    return <LoadError message={result.error} />;
  }
  const { jobOrder: o, canEdit } = result.data;
  if (!canEdit) redirect(`/employer/jobs/${id}`);
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Edit job order" back={{ href: `/employer/jobs/${id}`, label: o.title }} />
      <JobOrderForm
        jobOrderId={id}
        initial={{
          title: o.title,
          jobType: o.job_type ?? "",
          openings: o.openings,
          payMin: o.pay_min,
          payMax: o.pay_max,
          payPeriod: o.pay_period,
          startDate: o.start_date,
          location: o.location,
          requirements: o.requirements,
          description: o.description,
          requiredSkills: o.required_skills,
          urgency: o.urgency,
        }}
      />
    </div>
  );
}
