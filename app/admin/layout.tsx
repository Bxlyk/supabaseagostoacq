import { requireRole } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell/app-shell";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireRole(["admin"]);
  return <AppShell user={user}>{children}</AppShell>;
}
