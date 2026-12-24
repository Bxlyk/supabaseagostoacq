"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellIcon, BellRing, CircleAlert, Handshake, MessageCircle, Star, type LucideIcon } from "lucide-react";
import type { ShellNotification } from "@/lib/portal/shell-data";
import { markNotificationsRead } from "@/lib/portal/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const TYPE_CONFIG: Record<string, { icon: LucideIcon; color: string }> = {
  action: { icon: Star, color: "bg-brand" },
  info: { icon: MessageCircle, color: "bg-mint" },
  success: { icon: Handshake, color: "bg-mint" },
  warning: { icon: CircleAlert, color: "bg-amber-500" },
};
const DEFAULT_TYPE = { icon: BellRing, color: "bg-ink" };

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

function when(iso: string) {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString() ? timeFmt.format(date) : dayFmt.format(date);
}

function NotificationRow({ n, onOpen }: { n: ShellNotification; onOpen: (n: ShellNotification) => void }) {
  const config = TYPE_CONFIG[n.type ?? ""] ?? DEFAULT_TYPE;
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={cn(
        "flex w-full cursor-pointer gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
        !n.isRead && "bg-muted dark:bg-muted/30",
      )}
    >
      <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-white", config.color)}>
        <config.icon className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug font-medium">{n.title}</span>
        {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>}
        <span className="num mt-1 block text-[11px] text-muted-foreground">{when(n.createdAt)}</span>
      </span>
      {!n.isRead && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-mint" />}
    </button>
  );
}

/** Bell with an unread dot and the notification list. Promoted from Space `popover-03` + `badge-16` (dot). */
export function NotificationsPopover({ notifications, unreadCount }: { notifications: ShellNotification[]; unreadCount: number }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [items, markLocal] = useOptimistic(notifications, (current, id: string | null) =>
    current.map((n) => (id === null || n.id === id ? { ...n, isRead: true } : n)),
  );
  const [unread, setUnread] = useOptimistic(unreadCount, (count, change: number | "all") => (change === "all" ? 0 : Math.max(0, count + change)));
  const unreadItems = items.filter((n) => !n.isRead);

  function markAllRead() {
    startTransition(async () => {
      markLocal(null);
      setUnread("all");
      const result = await markNotificationsRead();
      if (!result.ok) toast.error(result.error);
    });
  }

  function open(n: ShellNotification) {
    startTransition(async () => {
      if (!n.isRead) {
        markLocal(n.id);
        setUnread(-1);
        await markNotificationsRead(n.id);
      }
      if (n.link) router.push(n.link);
    });
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon-lg"
            className="relative size-11 cursor-pointer overflow-visible rounded-full bg-background shadow-xs"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          />
        }
      >
        <BellIcon className="size-[18px]" />
        {unread > 0 && <span className="absolute top-2 right-2.5 size-2.5 rounded-full border-2 border-background bg-red-500" />}
      </PopoverTrigger>
      <PopoverContent className="w-[min(22rem,calc(100vw-2rem))] gap-0 rounded-2xl p-0" align="end">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <Badge variant="secondary" className="num px-1.5 py-0 text-xs">
                {unread} new
              </Badge>
            )}
          </div>
          {unread > 0 && (
            <Button variant="ghost" size="sm" onClick={markAllRead} className="h-auto cursor-pointer py-0.5 text-xs text-muted-foreground hover:text-foreground">
              Mark all read
            </Button>
          )}
        </div>
        <Tabs defaultValue="all" className="gap-0">
          <div className="border-b px-4 py-2">
            <TabsList className="h-8 w-full">
              <TabsTrigger value="all" className="flex-1 text-xs">
                All
              </TabsTrigger>
              <TabsTrigger value="unread" className="flex-1 text-xs">
                Unread {unreadItems.length > 0 && <span className="num text-xs">({unreadItems.length})</span>}
              </TabsTrigger>
            </TabsList>
          </div>
          {(["all", "unread"] as const).map((tab) => {
            const list = tab === "all" ? items : unreadItems;
            return (
              <TabsContent key={tab} value={tab} className="mt-0">
                <ScrollArea className="h-72">
                  {list.length > 0 ? (
                    <div className="divide-y">
                      {list.map((n) => (
                        <NotificationRow key={n.id} n={n} onOpen={open} />
                      ))}
                    </div>
                  ) : (
                    <div className="flex h-72 flex-col items-center justify-center gap-2">
                      <BellIcon className="size-8 text-muted-foreground/40" />
                      <p className="text-sm text-muted-foreground">You&apos;re all caught up!</p>
                    </div>
                  )}
                </ScrollArea>
              </TabsContent>
            );
          })}
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
