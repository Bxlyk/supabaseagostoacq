import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadCoverLetters } from "@/lib/data/seeker";
import { toJobOptions } from "@/lib/seeker/practice-data";
import { LoadError, PageHeading } from "@/components/space/kit/page";
import { CoverLetterWorkspace } from "@/components/space/seeker-cover-letters/cover-letter-workspace";
import { PracticeNav } from "@/components/space/seeker-practice/practice-nav";

export const metadata: Metadata = { title: "Cover letters" };

export default async function CoverLettersPage({ searchParams }: PageProps<"/app/cover-letters">) {
  await requireRole(["seeker"]);
  const params = await searchParams;
  const result = await loadCoverLetters();
  const data = result.ok ? result.data : { letters: [], matches: [], applications: [] };
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Cover letters" description="Draft a letter for a job and make it yours." />
      <PracticeNav current="/app/cover-letters" />
      <LoadError message={result.ok ? null : result.error} />
      <CoverLetterWorkspace
        jobs={toJobOptions(data.applications, data.matches)}
        initialJob={typeof params.job === "string" ? params.job : ""}
        letters={data.letters.map((row) => ({
          id: row.id,
          title: row.title,
          body: row.body,
          tone: row.tone,
          jobTitle: row.job_title,
          company: row.company,
          source: row.source,
          link: row.application_id ? `app:${row.application_id}` : row.job_match_id ? `match:${row.job_match_id}` : "",
          updatedAt: row.updated_at,
        }))}
      />
    </div>
  );
}
