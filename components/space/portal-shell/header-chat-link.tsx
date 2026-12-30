"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircleMore } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useIsLg } from "@/components/space/portal-shell/use-is-lg";

const MAX_COUNT = 99;

/** Phone header Chat with Bria. Hidden on the chat page and from `lg` up, where the floating button is used. */
export function HeaderChatLink({ href, unread }: { href: string; unread: number }) {
  const pathname = usePathname();
  const isLg = useIsLg();
  if (isLg || pathname === href) return null;
  const label = unread > MAX_COUNT ? `${MAX_COUNT}+` : String(unread);

  return (
    <Link
      href={href}
      aria-label={unread ? `Chat with Bria, ${unread} unread` : "Chat with Bria"}
      className="relative flex size-11 items-center justify-center rounded-full bg-mint text-mint-foreground shadow-[0_8px_20px_-10px_rgb(7_190_138/0.7)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <MessageCircleMore className="size-5" />
      {unread > 0 && (
        <Badge className="num absolute -top-1 -right-1 h-5 min-w-5 rounded-full border-2 border-background bg-red-500 px-1 text-xs text-white tabular-nums">
          {label}
        </Badge>
      )}
    </Link>
  );
}
