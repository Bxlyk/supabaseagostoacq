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
  chatUnread: number;
  newMatches: number;
  companyName: string | null;
  planLabel: string;
  rewriteUsed: number | null;
  rewriteLimit: number | null;
};

const NEW_MATCH_DAYS = 7;

/** Header, nav and chat badge data for the seeker and employer shells. Every read is under RLS. */
export async function loadShellData(user: CurrentUser): Promise<ShellData> {
  const supabase = await createClient();
  const since = new Date(Date.now() - NEW_MATCH_DAYS * 86_400_000).toISOString();

  const [notifications, unread, matches, company, usage] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, title, body, link, type, is_read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.schema("api").rpc("my_unread_counts"),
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
    user.role === "seeker" ? supabase.schema("api").rpc("my_plan_usage") : Promise.resolve({ data: null }),
  ]);

  const counts = unread.data?.[0];
  const rewrite = usage.data?.find((row) => row.tool === "rewrite") ?? usage.data?.[0];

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
    unreadNotifications: counts?.notifications ?? 0,
    chatUnread: counts?.messages ?? 0,
    newMatches: matches.count ?? 0,
    companyName: company.data?.company_name ?? null,
    planLabel: rewrite?.plan ? `${capitalize(rewrite.plan)} plan` : "Free plan",
    rewriteUsed: rewrite?.used ?? null,
    rewriteLimit: rewrite?.monthly_limit ?? null,
  };
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
