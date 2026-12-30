import { SidebarTrigger } from "@/components/ui/sidebar";
import UserDropdown from "@/components/space/dashboard-shell-13/user-dropdown";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import NotificationDropdown from "@/components/space/dashboard-shell-13/notification-dropdown";
import type { ShellNotification, ShellUser } from "@/components/space/dashboard-shell-13/types";
import { BellRing, SearchIcon } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/components/space/dashboard-shell-13/initials";
import { BrandWordmark } from "@/components/brand-mark";
import Link from "next/link";

type SiteHeaderProps = { user: ShellUser; notifications: ShellNotification[]; unreadCount: number };

function CandidateSearch({ className }: { className?: string }) {
  return (
    <form action="/admin/hires" role="search" className={className}>
      <InputGroup className="h-11 rounded-full lg:h-9">
        <InputGroupInput name="q" placeholder="Search candidates" aria-label="Search candidates or jobs" />
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}

export function SiteHeader({ user, notifications, unreadCount }: SiteHeaderProps) {
  const homeHref = user.role === "admin" ? "/admin" : "/staff";
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <SidebarTrigger className="-ml-1 size-11 cursor-pointer lg:size-8" />
          <Link href={homeHref} className="flex min-h-11 items-center overflow-visible lg:hidden" aria-label="Agosto ACQ home">
            <BrandWordmark />
          </Link>
          {user.role === "admin" && <CandidateSearch className="hidden lg:block" />}
        </div>
        <div className="flex items-center gap-2 lg:gap-3">
          <NotificationDropdown
            defaultOpen={false}
            align="center"
            notifications={notifications}
            unreadCount={unreadCount}
            trigger={
              <button
                type="button"
                aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
                className={cn(
                  "relative flex size-11 cursor-pointer items-center justify-center rounded-full p-2 hover:bg-accent lg:size-8",
                  unreadCount > 0 &&
                    "before:absolute before:bottom-0 before:left-1/2 before:z-10 before:h-2 before:w-2 before:rounded-full before:bg-red-500 before:top-1",
                )}
              >
                <BellRing className="size-4" />
              </button>
            }
          />
          <UserDropdown
            defaultOpen={false}
            align="center"
            user={user}
            trigger={
              <button type="button" aria-label="Account menu" className="rounded-full">
                <Avatar className="size-11 cursor-pointer lg:size-8">
                  {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
                  <AvatarFallback>{initialsOf(user.fullName || user.email)}</AvatarFallback>
                </Avatar>
              </button>
            }
          />
        </div>
      </div>
      {user.role === "admin" && <CandidateSearch className="lg:hidden" />}
    </div>
  );
}
