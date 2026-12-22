import { requireRole } from "@/lib/auth/session";
import { BackOfficeShell } from "@/components/space/dashboard-shell-13/back-office-shell";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireRole(["admin"]);
  return (
    <BackOfficeShell user={user} role="admin">
      {children}
    </BackOfficeShell>
  );
}
