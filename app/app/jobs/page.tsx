import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadMatchingReadiness } from "@/lib/data/seeker";
import { loadJobBoard } from "@/lib/seeker/jobs-data";
import { loadResumes } from "@/lib/seeker/resumes-data";
import { JobBoard } from "@/components/space/seeker-jobs/job-board";
import { MatchingReadiness } from "@/components/space/seeker-jobs/matching-readiness";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage({ searchParams }: PageProps<"/app/jobs">) {
  const user = await requireRole(["seeker"]);
  const { q } = await searchParams;
  const initialQuery = typeof q === "string" ? q : "";
  const [board, resumes, readiness] = await Promise.all([loadJobBoard(), loadResumes(user.id, user.fullName), loadMatchingReadiness()]);
  const primary = resumes.resumes.find((resume) => resume.isPrimary) ?? resumes.resumes[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      {(board.error || resumes.error) && (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{board.error ?? resumes.error}</p>
      )}
      {readiness.ok && !readiness.data.onboardingComplete && <MatchingReadiness ready={readiness.data.ready} />}
      <JobBoard
        matches={board.matches}
        lastUpdatedAt={board.lastUpdatedAt}
        primaryResume={primary ? { id: primary.id, content: primary.content } : null}
        initialQuery={initialQuery}
      />
    </div>
  );
}
