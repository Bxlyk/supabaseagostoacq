import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { loadEmployerJobOrder } from "@/lib/employer/job-order";
import { isUuid } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { JobOrderForm } from "@/components/space/employer-jobs/job-order-form";
import { LoadError, PageHeading } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Edit job order" };

export default async function EditJobOrderPage({ params }: PageProps<"/employer/jobs/[id]/edit">) {
  const user = await requireRole(["client"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { data: o, error } = await loadEmployerJobOrder(id, user.id);
  if (error) return <LoadError message={loadError(error, "Could not load this job order.")} />;
  if (!o) notFound();
  if (o.status !== "received") redirect(`/employer/jobs/${id}`);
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
