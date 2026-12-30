"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellIcon } from "lucide-react";
import { markNotificationsRead } from "@/lib/actions/messages";
import type { ShellNotification } from "@/lib/portal/shell-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const timeFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Notifications popover promoted from Space `popover-03`, with the `badge-16` unread dot. */
export function NotificationsPopover({
  notifications,
  unreadCount,
}: {
  notifications: ShellNotification[];
  unreadCount: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const unreadItems = useMemo(() => notifications.filter((n) => !n.isRead), [notifications]);

  const markAll = () => {
    startTransition(async () => {
      await markNotificationsRead();
      router.refresh();
    });
  };

  const openItem = (item: ShellNotification) => {
    startTransition(async () => {
      if (!item.isRead) await markNotificationsRead([item.id]);
      setOpen(false);
      if (item.link) router.push(item.link);
      else router.refresh();
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="outline" size="icon" className="relative size-11 cursor-pointer rounded-full lg:size-10" />}
      >
        <BellIcon className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="border-background absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 bg-sky-400" />
        )}
        <span className="sr-only">{unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}</span>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">Notifications</span>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="px-1.5 py-0 text-xs">
                {unreadCount} new
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={markAll}
              disabled={pending}
              className="h-auto cursor-pointer py-0.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Mark all read
            </Button>
          )}
        </div>
        <Tabs defaultValue="all" className="gap-0">
          <div className="border-b px-4 py-2">
            <TabsList className="h-11 w-full lg:h-8">
              <TabsTrigger value="all" className="flex-1 text-xs">
                All
              </TabsTrigger>
              <TabsTrigger value="unread" className="flex-1 text-xs">
                Unread
                {unreadCount > 0 && <span className="text-xs">({unreadCount})</span>}
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="all" className="mt-0">
            <NotificationList items={notifications} onOpen={openItem} />
          </TabsContent>
          <TabsContent value="unread" className="mt-0">
            <NotificationList items={unreadItems} onOpen={openItem} />
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}

function NotificationList({
  items,
  onOpen,
}: {
  items: ShellNotification[];
  onOpen: (item: ShellNotification) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2">
        <BellIcon className="h-8 w-8 text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground">You&apos;re all caught up!</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-64">
      <div className="divide-y">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onOpen(item)}
            className={cn(
              "flex w-full cursor-pointer gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
              !item.isRead && "bg-muted dark:bg-muted/30",
            )}
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{item.title}</p>
              {item.body && <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.body}</p>}
              <p className="num mt-1 text-xs text-muted-foreground">{timeFmt.format(new Date(item.createdAt))}</p>
            </div>
            {!item.isRead && <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
          </button>
        ))}
      </div>
    </ScrollArea>
  );
}
