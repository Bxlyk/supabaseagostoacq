import { requireRole } from "@/lib/auth/session";
import { navForRole, settingsHrefForRole } from "@/lib/navigation";
import { loadShellData } from "@/lib/portal/shell-data";
import { PortalShell } from "@/components/space/portal-shell/portal-shell";
import { initialsOf } from "@/components/space/portal-shell/nav-icons";

export default async function EmployerLayout({ children }: LayoutProps<"/employer">) {
  const user = await requireRole(["client"]);
  const shell = await loadShellData(user);
  const name = shell.companyName ?? user.fullName ?? user.email;

  return (
    <PortalShell
      nav={navForRole(user.role)}
      rootHref="/employer"
      chatHref={null}
      shell={shell}
      user={{
        name,
        email: user.email,
        initials: initialsOf(shell.companyName ?? user.fullName, user.email),
        subtitle: "Employer",
        settingsHref: settingsHrefForRole(user.role),
        plansHref: null,
      }}
    >
      {children}
    </PortalShell>
  );
}
