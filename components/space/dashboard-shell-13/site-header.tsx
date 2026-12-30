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

type SiteHeaderProps = { user: ShellUser; notifications: ShellNotification[]; unreadCount: number };

export function SiteHeader({ user, notifications, unreadCount }: SiteHeaderProps) {
  return (
    <div className="flex w-full items-center justify-between">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="-ml-1 h-8 w-8 cursor-pointer max-lg:size-11" />
        {user.role === "admin" && (
          <form action="/admin/hires" role="search">
            <InputGroup className="h-9 rounded-full max-lg:h-11">
              <InputGroupInput name="q" placeholder="Search candidates" aria-label="Search candidates or jobs" />
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
            </InputGroup>
          </form>
        )}
      </div>
      <div className="flex items-center gap-3">
        <NotificationDropdown
          defaultOpen={false}
          align="center"
          notifications={notifications}
          unreadCount={unreadCount}
          trigger={
            <div
              aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
              className={cn(
                "relative flex size-11 cursor-pointer items-center justify-center rounded-full p-2 hover:bg-accent lg:size-8",
                unreadCount > 0 &&
                  "before:absolute before:bottom-0 before:left-1/2 before:z-10 before:w-2 before:h-2 before:rounded-full before:bg-red-500 before:top-1",
              )}
            >
              <BellRing className="size-4" />
            </div>
          }
        />
        <UserDropdown
          defaultOpen={false}
          align="center"
          user={user}
          trigger={
            <div className="rounded-full">
              <Avatar className="size-11 cursor-pointer lg:size-8">
                {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
                <AvatarFallback>{initialsOf(user.fullName || user.email)}</AvatarFallback>
              </Avatar>
            </div>
          }
        />
      </div>
    </div>
  );
}
