import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadResumes } from "@/lib/seeker/resumes-data";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { LoadError } from "@/components/space/kit/page";
import { ShareManager } from "@/components/space/resume-share/share-manager";
import { ResumeWorkspace } from "@/components/space/seeker-resumes/resume-workspace";

export const metadata: Metadata = { title: "Resume" };

export default async function ResumesPage({ searchParams }: PageProps<"/app/resumes">) {
  const user = await requireRole(["seeker"]);
  const params = await searchParams;
  const selectedId = typeof params.id === "string" ? params.id : null;
  const supabase = await createClient();
  const [data, shares, comments] = await Promise.all([
    loadResumes(user.id, user.fullName),
    supabase.from("resume_shares").select("id, resume_id, token, allow_comments, expires_at, revoked_at, view_count, created_at").eq("seeker_id", user.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("resume_share_comments").select("id, share_id, author_name, body, is_resolved, created_at").eq("seeker_id", user.id).order("created_at", { ascending: false }).limit(300),
  ]);
  const titles = new Map(data.resumes.map((r) => [r.id, r.title]));
  const now = new Date();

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
      <LoadError message={loadError(shares.error ?? comments.error, "Could not load your share links.")} />
      <ShareManager
        resumes={data.resumes.map((r) => ({ id: r.id, title: r.title, hasFile: r.hasFile }))}
        shares={(shares.data ?? []).map((s) => ({
          id: s.id,
          token: s.token,
          resumeTitle: titles.get(s.resume_id) ?? "Resume",
          allowComments: s.allow_comments,
          expiresAt: s.expires_at,
          createdAt: s.created_at,
          views: s.view_count,
          state: s.revoked_at ? "revoked" : s.expires_at && new Date(s.expires_at) <= now ? "expired" : "active",
          comments: (comments.data ?? []).filter((c) => c.share_id === s.id).map((c) => ({ id: c.id, author: c.author_name, body: c.body, resolved: c.is_resolved, at: c.created_at })),
        }))}
      />
    </div>
  );
}
