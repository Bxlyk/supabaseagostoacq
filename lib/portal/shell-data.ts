import "server-only";
import type { CurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type ShellNotification = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  type: string | null;
  isRead: boolean;
  createdAt: string;
};

export type ShellData = {
  notifications: ShellNotification[];
  unreadNotifications: number;
  /** Unread messages from Bria in the user's chat thread. */
  chatUnread: number;
  /** Seeker only: unseen, unapplied matches from the last week (the "12 new" chip on Jobs). */
  newMatches: number;
  /** Employer only: company name for the header. */
  companyName: string | null;
};

const NEW_MATCH_DAYS = 7;

/** Header, nav and chat badge data for the seeker and employer shells. Every read is under RLS. */
export async function loadShellData(user: CurrentUser): Promise<ShellData> {
  const supabase = await createClient();
  const since = new Date(Date.now() - NEW_MATCH_DAYS * 86_400_000).toISOString();

  const [notifications, unread, chat, matches, company] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, title, body, link, type, is_read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
    supabase.from("thread_unread_counts").select("unread_count"),
    user.role === "seeker"
      ? supabase
          .from("job_matches")
          .select("id", { count: "exact", head: true })
          .eq("seeker_id", user.id)
          .eq("is_hidden", false)
          .is("applied_at", null)
          .gte("created_at", since)
      : Promise.resolve({ count: 0 }),
    user.role === "client"
      ? supabase.from("client_profiles").select("company_name").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    notifications: (notifications.data ?? []).map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      link: n.link,
      type: n.type,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at ?? new Date().toISOString(),
    })),
    unreadNotifications: unread.count ?? 0,
    chatUnread: (chat.data ?? []).reduce((sum, row) => sum + (row.unread_count ?? 0), 0),
    newMatches: matches.count ?? 0,
    companyName: company.data?.company_name ?? null,
  };
}
