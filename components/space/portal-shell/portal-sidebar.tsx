"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { NAV_ICONS, isActivePath } from "@/components/space/portal-shell/nav-icons";

/** Desktop sidebar: wordmark, labeled nav, promo slot, user footer. Hidden on phones. */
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
  footer?: ReactNode;
}) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-4 py-6 lg:flex">
      <Link href={rootHref} className="relative mb-6 block h-[4.5rem] overflow-hidden px-1" aria-label="Agosto ACQ home">
        <Image
          src="/brand/agosto-acquisitions-wordmark.png"
          alt="Agosto Acquisitions"
          fill
          sizes="220px"
          className="object-cover object-[center_48%]"
          priority
        />
      </Link>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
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
                "flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors",
                active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
              )}
            >
              <Icon className={cn("size-4", active && "text-mint-ink")} strokeWidth={1.75} />
              <span className="flex-1">{item.label}</span>
              {badge && <span className="num rounded-full bg-mint/10 px-2 py-0.5 text-[11px] text-mint-ink">{badge}</span>}
            </Link>
          );
        })}
      </nav>
      {promo && <div className="mt-4">{promo}</div>}
      {footer && <div className="mt-4 border-t border-sidebar-border pt-4">{footer}</div>}
    </aside>
  );
}
