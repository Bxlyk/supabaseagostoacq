import { requireRole } from "@/lib/auth/session";
import { AppShell } from "@/components/app-shell/app-shell";

export default async function SeekerLayout({ children }: LayoutProps<"/app">) {
  const user = await requireRole(["seeker"]);
  return <AppShell user={user}>{children}</AppShell>;
}
