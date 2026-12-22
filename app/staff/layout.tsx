import { requireRole } from "@/lib/auth/session";
import { BackOfficeShell } from "@/components/space/dashboard-shell-13/back-office-shell";

export default async function StaffLayout({ children }: LayoutProps<"/staff">) {
  const user = await requireRole(["staff", "admin"]);
  return (
    <BackOfficeShell user={user} role={user.role === "admin" ? "admin" : "staff"}>
      {children}
    </BackOfficeShell>
  );
}
