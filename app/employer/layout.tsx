import { requireRole } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell/app-shell";

export default async function EmployerLayout({ children }: LayoutProps<"/employer">) {
  const user = await requireRole(["client"]);
  return <AppShell user={user}>{children}</AppShell>;
}
