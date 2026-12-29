import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadResumes } from "@/lib/seeker/resumes-data";
import { ResumeWorkspace } from "@/components/space/seeker-resumes/resume-workspace";

export const metadata: Metadata = { title: "Resume" };

export default async function ResumesPage({ searchParams }: PageProps<"/app/resumes">) {
  const user = await requireRole(["seeker"]);
  const params = await searchParams;
  const selectedId = typeof params.id === "string" ? params.id : null;
  const data = await loadResumes(user.id, user.fullName);

  return (
    <div className="flex flex-col gap-6">
      {data.error && <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{data.error}</p>}
      <ResumeWorkspace
        resumes={data.resumes}
        selectedId={selectedId}
        fullName={data.fullName}
        location={data.location}
        desiredTitle={data.desiredTitle}
      />
    </div>
  );
}
