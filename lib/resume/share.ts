import "server-only";
import { parseResumeContent, type ResumeContent } from "@/lib/resume/content";
import { createAdminClient } from "@/lib/supabase/admin";

export type SharedResume = {
  title: string;
  ownerFirstName: string;
  content: ResumeContent | null;
  resumeText: string | null;
  allowComments: boolean;
  expiresAt: string | null;
};

/** Opens a resume share link for a public page (counts a view). Null when revoked, expired or unknown. */
export async function openResumeShare(token: string): Promise<SharedResume | null> {
  if (!/^[0-9a-f]{48}$/.test(token)) return null;
  const { data } = await createAdminClient().schema("api").rpc("server_open_resume_share", { p_token: token });
  const row = data?.[0];
  if (!row) return null;
  return {
    title: row.title,
    ownerFirstName: row.owner_first_name,
    content: parseResumeContent(row.content),
    resumeText: row.resume_text,
    allowComments: row.allow_comments,
    expiresAt: row.expires_at,
  };
}
