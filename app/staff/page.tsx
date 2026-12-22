import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app-shell/page-header";
import { StatTile } from "@/components/app-shell/stat-tile";

export const metadata: Metadata = { title: "Staff overview" };

export default async function StaffHomePage() {
  const supabase = await createClient();

  const [openOrders, inReview, pendingReviews, unreadThreads] = await Promise.all([
    supabase.from("job_orders").select("id", { count: "exact", head: true }).in("status", ["received", "sourcing", "interviewing"]),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("status", "reviewing"),
    supabase.from("candidate_reviews").select("id", { count: "exact", head: true }).eq("decision", "pending"),
    supabase.from("thread_unread_counts").select("thread_id", { count: "exact", head: true }).gt("unread_count", 0),
  ]);

  return (
    <>
      <PageHeader title="Overview" description="What needs attention today." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Open job orders" value={openOrders.count ?? 0} />
        <StatTile label="Applications in review" value={inReview.count ?? 0} />
        <StatTile label="Waiting on employer" value={pendingReviews.count ?? 0} />
        <StatTile label="Unread chats" value={unreadThreads.count ?? 0} />
      </div>
    </>
  );
}
