import type { ReactNode } from "react";
import Link from "next/link";
import type { NavItem } from "@/lib/navigation";
import type { ShellData } from "@/lib/portal/shell-data";
import { BrandLogo } from "@/components/brand-mark";
import { BottomNav } from "@/components/space/portal-shell/bottom-nav";
import { ChatButton } from "@/components/space/portal-shell/chat-button";
import { NotificationsPopover } from "@/components/space/portal-shell/notifications-popover";
import { PortalSidebar } from "@/components/space/portal-shell/portal-sidebar";
import { HeaderUserMenu, SidebarUserMenu, type ShellUser } from "@/components/space/portal-shell/user-menu";

/**
 * Seeker and employer frame (Homely samples): desktop sidebar, phone bottom bar,
 * bell + avatar header, soft blue wash behind the page top, optional floating chat button.
 */
export function PortalShell({
  nav,
  rootHref,
  user,
  shell,
  chatHref,
  navBadges,
  promo,
  children,
}: {
  nav: NavItem[];
  rootHref: string;
  user: ShellUser;
  shell: ShellData;
  chatHref: string | null;
  navBadges?: Partial<Record<string, string>>;
  promo?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-1 bg-background">
      <PortalSidebar items={nav} rootHref={rootHref} badges={navBadges} promo={promo} footer={<SidebarUserMenu user={user} />} />

      <div className="relative flex min-w-0 flex-1 flex-col">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-linear-to-b from-[#e4ecfb] via-[#eef3fc]/70 to-transparent" />

        <header className="relative flex lg:z-10 items-center justify-between gap-3 px-5 pt-5 lg:absolute lg:top-0 lg:right-0 lg:px-10 lg:pt-8">
          <Link href={rootHref} className="lg:hidden" aria-label="Home">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-3">
            <NotificationsPopover notifications={shell.notifications} unreadCount={shell.unreadNotifications} />
            <span className="lg:hidden">
              <HeaderUserMenu user={user} />
            </span>
          </div>
        </header>

        <main className="relative flex-1 px-5 pt-5 pb-36 lg:px-10 lg:pt-8 lg:pb-24">{children}</main>
      </div>

      <BottomNav items={nav} rootHref={rootHref} />
      {chatHref && <ChatButton href={chatHref} unread={shell.chatUnread} />}
    </div>
  );
}
