"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { NAV_ICONS, isActivePath } from "@/components/space/portal-shell/nav-icons";

/** Phone tab bar (five items). Space has no tab-bar block; styling follows the Homely samples. */
export function BottomNav({ items, rootHref }: { items: NavItem[]; rootHref: string }) {
  const pathname = usePathname();
  const tabs = items.filter((item) => !item.desktopOnly).slice(0, 5);

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 rounded-t-3xl border-t border-border bg-background/95 px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_-12px_rgb(23_32_35/0.15)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map((item) => {
          const Icon = NAV_ICONS[item.icon];
          const active = isActivePath(pathname, item.href, rootHref);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="flex min-h-11 flex-col items-center gap-1 py-1 text-[11px] font-medium"
              >
                <span
                  className={cn(
                    "flex h-11 w-14 items-center justify-center rounded-full transition-colors",
                    active ? "bg-accent text-mint-ink" : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className={active ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
