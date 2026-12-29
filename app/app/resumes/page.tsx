import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadResumeShares, loadShareCommentsVisible } from "@/lib/data/seeker";
import { loadResumes } from "@/lib/seeker/resumes-data";
import { LoadError } from "@/components/space/kit/page";
import { ShareManager } from "@/components/space/resume-share/share-manager";
import { ResumeWorkspace } from "@/components/space/seeker-resumes/resume-workspace";

export const metadata: Metadata = { title: "Resume" };

export default async function ResumesPage({ searchParams }: PageProps<"/app/resumes">) {
  const user = await requireRole(["seeker"]);
  const params = await searchParams;
  const selectedId = typeof params.id === "string" ? params.id : null;
  const [data, shares, visible] = await Promise.all([loadResumes(user.id, user.fullName), loadResumeShares(), loadShareCommentsVisible()]);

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
      <LoadError message={shares.ok ? null : shares.error} />
      <ShareManager
        commentsVisible={visible.ok && visible.data}
        resumes={data.resumes.map((r) => ({ id: r.id, title: r.title, hasFile: r.hasFile }))}
        shares={(shares.ok ? shares.data : []).map((s) => ({
          id: s.id,
          token: s.token,
          resumeTitle: s.resumeTitle ?? "Resume",
          allowComments: s.allow_comments,
          expiresAt: s.expires_at,
          createdAt: s.created_at,
          views: s.view_count,
          state: s.active ? "active" : s.revoked_at ? "revoked" : "expired",
          comments: s.comments.map((c) => ({ id: c.id, author: c.author_name, body: c.body, resolved: c.is_resolved, at: c.created_at })),
        }))}
      />
    </div>
  );
}
