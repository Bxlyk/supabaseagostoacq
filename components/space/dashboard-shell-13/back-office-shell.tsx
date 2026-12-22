import "server-only";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import type { CurrentUser } from "@/lib/auth/session";
import AppSidebar from "@/components/space/dashboard-shell-13/app-sidebar";
import type { BackOfficeRole, ShellNotification } from "@/components/space/dashboard-shell-13/types";

/** Staff and admin frame. Seekers and employers keep the mobile-first AppShell. */
export async function BackOfficeShell({
  user,
  role,
  children,
}: {
  user: CurrentUser;
  role: BackOfficeRole;
  children: ReactNode;
}) {
  const supabase = await createClient();
  const [profile, recent, unread] = await Promise.all([
    supabase.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle(),
    supabase
      .from("notifications")
      .select("id, title, body, type, link, created_at, is_read")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false),
  ]);

  const notifications: ShellNotification[] = (recent.data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    type: n.type,
    link: n.link,
    createdAt: n.created_at ?? new Date().toISOString(),
    isRead: Boolean(n.is_read),
  }));

  return (
    <AppSidebar
      user={{ fullName: user.fullName ?? "", email: user.email, role, avatarUrl: profile.data?.avatar_url ?? null }}
      notifications={notifications}
      unreadCount={unread.count ?? 0}
    >
      {children}
    </AppSidebar>
  );
}
