import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { PageHeader } from "@/components/app-shell/page-header";
import { StatTile } from "@/components/app-shell/stat-tile";

export const metadata: Metadata = { title: "Home" };

export default async function SeekerHomePage() {
  const user = await requireRole(["seeker"]);
  const supabase = await createClient();

  const [matches, applications, interviews] = await Promise.all([
    supabase.from("job_matches").select("id", { count: "exact", head: true }).eq("is_hidden", false),
    supabase.from("applications").select("id", { count: "exact", head: true }),
    supabase.from("interviews").select("id", { count: "exact", head: true }).eq("status", "scheduled"),
  ]);

  const firstName = user.fullName?.split(" ")[0];

  return (
    <>
      <PageHeader
        title={firstName ? `Hi ${firstName}` : "Welcome"}
        description="Your job search at a glance."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Matched jobs" value={matches.count ?? 0} />
        <StatTile label="Applications" value={applications.count ?? 0} />
        <StatTile label="Interviews scheduled" value={interviews.count ?? 0} />
      </div>
      <p className="mt-8 text-sm text-muted-foreground">
        Keep your profile current in{" "}
        <Link href="/app/settings" className="font-medium text-foreground underline-offset-4 hover:underline">
          Settings
        </Link>{" "}
        so Bria can match you to the right roles.
      </p>
    </>
  );
}
