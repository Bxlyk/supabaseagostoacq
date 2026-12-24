"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { BrandWordmark } from "@/components/brand-mark";
import { NAV_ICONS, isActivePath } from "@/components/space/portal-shell/nav-icons";

/**
 * Desktop sidebar, promoted from Space `sidebar-01`: logo header, flat icon nav,
 * promo card under the nav, and (from `sidebar-05`) the user row in the footer.
 */
export function PortalSidebar({
  items,
  rootHref,
  badges,
  promo,
  footer,
}: {
  items: NavItem[];
  rootHref: string;
  badges?: Partial<Record<string, string>>;
  promo?: ReactNode;
  footer: ReactNode;
}) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
      <div className="px-6 pt-6 pb-4">
        <Link href={rootHref} aria-label="Home">
          <BrandWordmark width={128} />
        </Link>
      </div>

      <nav aria-label="Main" className="flex flex-col gap-1 px-4">
        {items.map((item) => {
          const Icon = NAV_ICONS[item.icon];
          const active = isActivePath(pathname, item.href, rootHref);
          const badge = badges?.[item.href];
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors",
                active ? "bg-accent text-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-foreground",
              )}
            >
              <Icon className={cn("size-[18px]", active ? "text-mint" : "text-muted-foreground")} strokeWidth={1.75} />
              <span className="flex-1">{item.label}</span>
              {badge && <span className="num rounded-full bg-accent px-2 py-0.5 text-[11px] text-mint ring-1 ring-mint/20">{badge}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3 p-4">
        {promo}
        {footer}
      </div>
    </aside>
  );
}
