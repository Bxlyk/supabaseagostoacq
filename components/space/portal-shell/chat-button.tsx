"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircleMore } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const MAX_COUNT = 99;

/** Floating "Chat with Bria" button. Count badge follows Space `badge-16`. Hidden on the chat page. */
export function ChatButton({ href, unread }: { href: string; unread: number }) {
  const pathname = usePathname();
  if (pathname === href) return null;
  const label = unread > MAX_COUNT ? `${MAX_COUNT}+` : String(unread);

  return (
    <Link
      href={href}
      aria-label={unread ? `Chat with Bria, ${unread} unread` : "Chat with Bria"}
      className="fixed right-4 bottom-32 z-40 flex size-14 items-center justify-center rounded-full bg-mint text-mint-foreground shadow-[0_10px_30px_-8px_rgb(7_190_138/0.6)] transition-transform hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none lg:right-8 lg:bottom-8 lg:size-auto lg:gap-2 lg:px-5 lg:py-3.5"
    >
      <MessageCircleMore className="size-6 lg:size-5" />
      <span className="hidden text-sm font-semibold lg:inline">Chat with Bria</span>
      {unread > 0 && (
        <Badge className="num absolute -top-1 -right-1 h-5 min-w-5 rounded-full border-2 border-background bg-red-500 px-1 text-xs text-white tabular-nums">
          {label}
        </Badge>
      )}
    </Link>
  );
}
