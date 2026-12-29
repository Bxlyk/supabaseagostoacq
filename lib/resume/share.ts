import "server-only";
import { isMissingSchema } from "@/lib/actions/result";
import { parseResumeContent, type ResumeContent } from "@/lib/resume/content";
import { createAdminClient } from "@/lib/supabase/admin";

export type SharedResume = {
  title: string;
  ownerFirstName: string;
  content: ResumeContent | null;
  resumeText: string | null;
  allowComments: boolean;
  expiresAt: string | null;
  /** Open comments left on this link, or null while shared comments are not enabled. */
  comments: SharedComment[] | null;
};

export type SharedComment = { author: string; body: string; at: string };

/** Opens a resume share link for a public page (counts a view). Null when revoked, expired or unknown. */
export async function openResumeShare(token: string): Promise<SharedResume | null> {
  if (!/^[0-9a-f]{48}$/.test(token)) return null;
  const api = createAdminClient().schema("api");
  const { data } = await api.rpc("server_open_resume_share", { p_token: token });
  const row = data?.[0];
  if (!row) return null;
  let comments: SharedComment[] | null = null;
  if (row.allow_comments) {
    const list = await api.rpc("server_resume_share_comments", { p_token: token });
    if (!list.error) comments = (list.data ?? []).map((c) => ({ author: c.author_name, body: c.body, at: c.created_at }));
    else if (!isMissingSchema(list.error)) {
      console.error("Could not load share comments", list.error.code ?? "unknown");
      comments = [];
    }
  }
  return {
    title: row.title,
    ownerFirstName: row.owner_first_name,
    content: parseResumeContent(row.content),
    resumeText: row.resume_text,
    allowComments: row.allow_comments,
    expiresAt: row.expires_at,
    comments,
  };
}
