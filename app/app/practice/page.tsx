import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadPractice } from "@/lib/seeker/practice-data";
import { LoadError, PageHeading } from "@/components/space/kit/page";
import { PracticeHub } from "@/components/space/seeker-practice/practice-hub";
import { PracticeNav } from "@/components/space/seeker-practice/practice-nav";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage({ searchParams }: PageProps<"/app/practice">) {
  await requireRole(["seeker"]);
  const params = await searchParams;
  const data = await loadPractice();
  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Practice" description="Rehearse interviews and sharpen your search." />
      <PracticeNav current="/app/practice" />
      <LoadError message={data.error} />
      <PracticeHub
        sessions={data.sessions}
        targetTitle={data.targetTitle}
        jobs={data.jobs}
        remaining={data.remaining}
        initialJob={typeof params.job === "string" ? params.job : ""}
      />
    </div>
  );
}
