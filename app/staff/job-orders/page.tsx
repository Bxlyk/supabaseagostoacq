import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { companyName, loadPeople } from "@/lib/backoffice/people";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { JobOrdersTable } from "@/components/space/backoffice/job-orders-table";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Job orders" };

export default async function StaffJobOrdersPage() {
  await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_orders")
    .select("id, title, client_id, job_type, status, urgency, openings, openings_filled, pay_min, pay_max, pay_period, assigned_staff_id, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  const orders = data ?? [];
  const [{ people, error: peopleError }, apps] = await Promise.all([
    loadPeople(orders.flatMap((o) => [o.client_id, o.assigned_staff_id])),
    supabase.from("applications").select("job_order_id").in("job_order_id", orders.map((o) => o.id)),
  ]);
  const counts = new Map<string, number>();
  for (const a of apps.data ?? []) if (a.job_order_id) counts.set(a.job_order_id, (counts.get(a.job_order_id) ?? 0) + 1);

  return (
    <BackOfficePage title="Job orders" description="Every role employers have asked Agosto to fill.">
      <LoadError message={loadError(error ?? peopleError ?? apps.error, "Could not load job orders.")} />
      {!error &&
        (orders.length === 0 ? (
          <EmptyState title="No job orders yet" description="New employer requests will appear here." />
        ) : (
          <JobOrdersTable
            orders={orders.map((o) => ({
              id: o.id,
              title: o.title,
              company: companyName(people, o.client_id),
              jobType: o.job_type,
              status: o.status ?? "received",
              urgency: o.urgency,
              openings: o.openings,
              filled: o.openings_filled,
              payMin: o.pay_min,
              payMax: o.pay_max,
              payPeriod: o.pay_period,
              assignee: o.assigned_staff_id ? (people.get(o.assigned_staff_id)?.name ?? null) : null,
              createdAt: o.created_at,
              applicants: counts.get(o.id) ?? 0,
            }))}
          />
        ))}
    </BackOfficePage>
  );
}
