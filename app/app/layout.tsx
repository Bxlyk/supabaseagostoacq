import { requireRole } from "@/lib/auth/session";
import { chatHrefForRole, navForRole, settingsHrefForRole } from "@/lib/navigation";
import { loadShellData } from "@/lib/portal/shell-data";
import { PortalShell } from "@/components/space/portal-shell/portal-shell";
import { PlanPromoCard } from "@/components/space/portal-shell/plan-promo-card";
import { initialsOf } from "@/components/space/portal-shell/nav-icons";

export default async function SeekerLayout({ children }: LayoutProps<"/app">) {
  const user = await requireRole(["seeker"]);
  const shell = await loadShellData(user);
  const name = user.fullName ?? user.email;
  const usage =
    shell.rewriteUsed != null && shell.rewriteLimit != null
      ? `${shell.rewriteUsed} of ${shell.rewriteLimit} rewrites used`
      : null;

  return (
    <PortalShell
      nav={navForRole(user.role)}
      rootHref="/app"
      chatHref={chatHrefForRole(user.role)}
      shell={shell}
      navBadges={shell.newMatches > 0 ? { "/app/jobs": `${shell.newMatches} new` } : undefined}
      user={{
        name,
        email: user.email,
        initials: initialsOf(user.fullName, user.email),
        subtitle: `${shell.planLabel} · Seeker`,
        settingsHref: settingsHrefForRole(user.role),
        plansHref: "/app/plans",
      }}
      promo={
        <PlanPromoCard
          label={shell.planLabel}
          title="Unlock unlimited AI"
          body="Unlimited resume, cover letter and networking AI."
          cta="See plans"
          href="/app/plans"
          usage={usage}
        />
      }
    >
      {children}
    </PortalShell>
  );
}
