import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadJobOptions } from "@/lib/seeker/practice-data";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { LoadError, PageHeading } from "@/components/space/kit/page";
import { CoverLetterWorkspace } from "@/components/space/seeker-cover-letters/cover-letter-workspace";
import { PracticeNav } from "@/components/space/seeker-practice/practice-nav";

export const metadata: Metadata = { title: "Cover letters" };

export default async function CoverLettersPage({ searchParams }: PageProps<"/app/cover-letters">) {
  await requireRole(["seeker"]);
  const params = await searchParams;
  const supabase = await createClient();
  const [{ data, error }, jobs] = await Promise.all([
    supabase.from("cover_letters").select("id, title, body, tone, job_title, company, source, job_match_id, application_id, updated_at").order("updated_at", { ascending: false }).limit(100),
    loadJobOptions(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Cover letters" description="Draft a letter for a job and make it yours." />
      <PracticeNav current="/app/cover-letters" />
      <LoadError message={loadError(error, "Could not load your cover letters.")} />
      <CoverLetterWorkspace
        jobs={jobs}
        initialJob={typeof params.job === "string" ? params.job : ""}
        letters={(data ?? []).map((row) => ({
          id: row.id,
          title: row.title,
          body: row.body,
          tone: row.tone,
          jobTitle: row.job_title,
          company: row.company,
          source: row.source,
          linkedTo: row.application_id ? "application" : row.job_match_id ? "match" : null,
          updatedAt: row.updated_at,
        }))}
      />
    </div>
  );
}
