import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app-shell/page-header";
import { StatTile } from "@/components/app-shell/stat-tile";

export const metadata: Metadata = { title: "Admin overview" };

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default async function AdminHomePage() {
  const supabase = await createClient();

  const [months, orders] = await Promise.all([
    supabase.schema("reporting").from("hires_by_month").select("*"),
    supabase.schema("reporting").from("job_orders_summary").select("*"),
  ]);

  const rows = months.data ?? [];
  const hires = rows.reduce((n, r) => n + (r.hires ?? 0), 0);
  const fallOffs = rows.reduce((n, r) => n + (r.fall_offs ?? 0), 0);
  const fees = rows.reduce((n, r) => n + Number(r.placement_fees ?? 0), 0);
  const openOrders = (orders.data ?? []).filter((o) =>
    ["received", "sourcing", "interviewing"].includes(o.status ?? ""),
  ).length;

  return (
    <>
      <PageHeader
        title="Overview"
        description="Hiring across every employer."
        actions={
          <Link
            href="/admin/hires"
            className="rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-brand-foreground"
          >
            Mark as hired
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Hires" value={hires} />
        <StatTile label="Fall-offs" value={fallOffs} />
        <StatTile label="Placement fees" value={money.format(fees)} />
        <StatTile label="Open job orders" value={openOrders} />
      </div>
    </>
  );
}
