import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyOf, loadStaff } from "@/lib/backoffice/people";
import { loadEmployerOptions, loadStaffJobOrders } from "@/lib/data/backoffice";
import { JobOrdersTable } from "@/components/space/backoffice/job-orders-table";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { NewStaffJobOrder } from "@/components/space/backoffice/staff-job-order";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Job orders" };

export default async function StaffJobOrdersPage() {
  await requireRole(["staff", "admin"]);
  const [result, employers, team] = await Promise.all([loadStaffJobOrders(), loadEmployerOptions(), loadStaff()]);
  const orders = result.ok ? result.data : [];

  return (
    <BackOfficePage
      title="Job orders"
      description="Every role employers have asked Agosto to fill."
      actions={<NewStaffJobOrder staff={team.staff} employers={(employers.ok ? employers.data : []).map((e) => ({ id: e.id, company: e.company, assignedStaffId: e.assignedStaffId }))} />}
    >
      <LoadError message={!result.ok ? result.error : !employers.ok ? employers.error : (team.error?.message ?? null)} />
      {result.ok &&
        (orders.length === 0 ? (
          <EmptyState title="No job orders yet" description="New employer requests will appear here. You can also open one for them." />
        ) : (
          <JobOrdersTable
            orders={orders.map((o) => ({
              id: o.id,
              title: o.title,
              company: companyOf(o.employer),
              jobType: o.job_type,
              status: o.status ?? "received",
              urgency: o.urgency,
              openings: o.openings,
              filled: o.openings_filled,
              payMin: o.pay_min,
              payMax: o.pay_max,
              payPeriod: o.pay_period,
              assignee: o.recruiter?.name ?? null,
              createdAt: o.created_at,
              applicants: o.applicants,
            }))}
          />
        ))}
    </BackOfficePage>
  );
}
