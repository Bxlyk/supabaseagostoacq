import type { ReactNode } from "react";
import Link from "next/link";
import type { NavItem } from "@/lib/navigation";
import type { ShellData } from "@/lib/portal/shell-data";
import { signOut } from "@/app/(auth)/actions";
import { BrandWordmark } from "@/components/brand-mark";
import { SkipLink } from "@/components/skip-link";
import { BottomNav } from "@/components/space/portal-shell/bottom-nav";
import { ChatButton } from "@/components/space/portal-shell/chat-button";
import { HeaderChatLink } from "@/components/space/portal-shell/header-chat-link";
import { NotificationsPopover } from "@/components/space/portal-shell/notifications-popover";
import { PortalSidebar } from "@/components/space/portal-shell/portal-sidebar";
import { HeaderUserMenu, SidebarUserMenu, type ShellUser } from "@/components/space/portal-shell/user-menu";

/** Seeker and employer frame: desktop sidebar, phone bottom bar, bell, optional Chat with Bria. */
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
    <div className="relative flex min-h-svh flex-1 bg-background max-lg:fixed max-lg:inset-0 max-lg:min-h-0 max-lg:overflow-hidden">
      <SkipLink />
      <form id="portal-sign-out" action={signOut} className="hidden" />
      <PortalSidebar
        items={nav}
        rootHref={rootHref}
        badges={navBadges}
        promo={promo}
        footer={<SidebarUserMenu user={user} />}
      />

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-linear-to-b from-[#e4ecfb] via-[#eef3fc]/70 to-transparent"
        />

        <header className="relative z-10 flex shrink-0 items-center justify-between gap-3 px-5 pt-4 lg:absolute lg:top-0 lg:right-0 lg:z-10 lg:px-10 lg:pt-8">
          <Link href={rootHref} className="flex min-h-11 items-center overflow-visible lg:hidden" aria-label="Home">
            <BrandWordmark />
          </Link>
          <div className="ml-auto flex items-center gap-2 lg:gap-3">
            {chatHref && <HeaderChatLink href={chatHref} unread={shell.chatUnread} />}
            <NotificationsPopover notifications={shell.notifications} unreadCount={shell.unreadNotifications} />
            <span className="lg:hidden">
              <HeaderUserMenu user={user} />
            </span>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-4 pb-6 outline-none lg:overflow-visible lg:px-10 lg:pt-8 lg:pb-28">{children}</main>
        <BottomNav items={nav} rootHref={rootHref} />
      </div>

      {chatHref && <ChatButton href={chatHref} unread={shell.chatUnread} />}
    </div>
  );
}
