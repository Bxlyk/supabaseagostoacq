"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { PRACTICE_TOOLS } from "@/lib/seeker/tools";
import { cn } from "@/lib/utils";

export function PracticeNav({ current }: { current: string }) {
  const scroller = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const reveal = () => {
      const active = node.querySelector<HTMLElement>("[aria-current=page]");
      active?.scrollIntoView({ inline: "center", block: "nearest" });
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(node);
    return () => observer.disconnect();
  }, [current]);

  if (PRACTICE_TOOLS.length < 2) return null;
  return (
    <nav
      ref={scroller}
      aria-label="Practice tools"
      className="-mx-5 flex snap-x snap-mandatory gap-2 overflow-x-auto px-5 pb-2 lg:mx-0 lg:flex-wrap lg:px-0"
    >
      {PRACTICE_TOOLS.map((tool) => (
        <Link
          key={tool.href}
          href={tool.href}
          aria-current={tool.href === current ? "page" : undefined}
          className={cn(
            "flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
            tool.href === current ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground",
          )}
        >
          <tool.icon className="size-4" />
          {tool.label}
        </Link>
      ))}
    </nav>
  );
}
