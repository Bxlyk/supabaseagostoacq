import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadTracker } from "@/lib/seeker/applications-data";
import { ApplicationBoard } from "@/components/space/seeker-tracker/application-board";

export const metadata: Metadata = { title: "Tracker" };

export default async function ApplicationsPage() {
  await requireRole(["seeker"]);
  const data = await loadTracker();

  return (
    <div className="flex flex-col gap-6">
      {data.error && <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{data.error}</p>}
      <ApplicationBoard applications={data.applications} nextInterview={data.nextInterview} />
    </div>
  );
}
