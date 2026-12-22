"use client";

import { useTransition, type ReactNode } from "react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BellRing, CircleAlert, Handshake, LucideIcon, MessageCircle, Star } from "lucide-react";
import { markNotificationsRead } from "@/app/staff/actions";
import type { ShellNotification } from "@/components/space/dashboard-shell-13/types";

type Props = {
  trigger: ReactNode;
  notifications: ShellNotification[];
  unreadCount: number;
  defaultOpen?: boolean;
  align?: "start" | "center" | "end";
};

type Tone = { textColor: string; bgColor: string; icon: LucideIcon };

const TONES: Record<string, Tone> = {
  action: { textColor: "text-blue-500", bgColor: "bg-blue-500/10", icon: Star },
  message: { textColor: "text-orange-400", bgColor: "bg-orange-400/10", icon: MessageCircle },
  success: { textColor: "text-teal-400", bgColor: "bg-teal-400/10", icon: Handshake },
  warning: { textColor: "text-red-500", bgColor: "bg-red-500/10", icon: CircleAlert },
};
const DEFAULT_TONE: Tone = { textColor: "text-sky-400", bgColor: "bg-sky-400/10", icon: BellRing };

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

function when(iso: string) {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString() ? timeFmt.format(date) : dayFmt.format(date);
}

const NotificationDropdown = ({
  trigger,
  notifications,
  unreadCount,
  defaultOpen,
  align = "end",
}: Props) => {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center justify-center">
      <DropdownMenu defaultOpen={defaultOpen}>
        <DropdownMenuTrigger>{trigger}</DropdownMenuTrigger>

        <DropdownMenuContent
          align={align}
          className="p-0 w-sm rounded-2xl data-open:slide-in-from-top-20! data-closed:slide-out-to-top-20 data-open:fade-in-0 data-closed:fade-out-0 data-closed:zoom-out-100 duration-400"
        >
          {/* title */}
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex items-center justify-between p-4">
              <p className="text-base font-medium text-popover-foreground">
                Notifications
              </p>
              {unreadCount > 0 && <Badge className="font-normal leading-0">{unreadCount} New</Badge>}
            </DropdownMenuLabel>
          </DropdownMenuGroup>

          {/* Notifications */}
          <DropdownMenuGroup>
            {notifications.length === 0 && (
              <p className="px-4 pb-4 text-sm text-muted-foreground">You&apos;re all caught up.</p>
            )}
            {notifications.map((n) => {
              const { bgColor, textColor, icon: Icon } = TONES[n.type ?? ""] ?? DEFAULT_TONE;
              return (
                <DropdownMenuItem
                  key={n.id}
                  className={cn(
                    "mx-1.5 my-1 p-2 flex items-center justify-between cursor-pointer",
                    n.isRead && "opacity-70",
                  )}
                  render={n.link ? <Link href={n.link} /> : undefined}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn("p-2.5 rounded-xl", bgColor, textColor)}>
                      <Icon size={20} className="size-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-popover-foreground">
                        {n.title}
                      </p>
                      <p className="max-w-52 truncate text-sm text-muted-foreground">
                        {n.body}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{when(n.createdAt)}</p>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>

          {/* button */}
          {unreadCount > 0 && (
            <div className="mx-1.5 my-1 p-2">
              <Button
                className="rounded-xl w-full cursor-pointer h-9 hover:bg-primary/80"
                disabled={pending}
                onClick={() => startTransition(async () => void (await markNotificationsRead()))}
              >
                Mark all as read
              </Button>
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default NotificationDropdown;
