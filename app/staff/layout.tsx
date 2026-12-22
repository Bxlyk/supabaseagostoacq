import { requireRole } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell/app-shell";

export default async function StaffLayout({ children }: LayoutProps<"/staff">) {
  const user = await requireRole(["staff", "admin"]);
  return <AppShell user={user}>{children}</AppShell>;
}
