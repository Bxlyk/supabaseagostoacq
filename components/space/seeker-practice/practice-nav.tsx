"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { PRACTICE_TOOLS } from "@/lib/seeker/tools";
import { cn } from "@/lib/utils";

export function PracticeNav({ current }: { current: string }) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const reveal = () => {
      const currentLink = scroller.querySelector<HTMLElement>('[aria-current="page"]');
      if (!currentLink) return;
      if (scroller.scrollWidth <= scroller.clientWidth + 1) return;
      const pad = 28;
      const scrollerBox = scroller.getBoundingClientRect();
      const linkBox = currentLink.getBoundingClientRect();
      if (linkBox.width === 0) return;
      if (linkBox.left < scrollerBox.left + pad) {
        scroller.scrollLeft -= scrollerBox.left + pad - linkBox.left;
      } else if (linkBox.right > scrollerBox.right - pad) {
        scroller.scrollLeft += linkBox.right - (scrollerBox.right - pad);
      }
    };

    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(scroller);
    window.addEventListener("resize", reveal);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reveal);
    };
  }, [current]);

  if (PRACTICE_TOOLS.length < 2) return null;
  return (
    <nav aria-label="Practice tools" className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-linear-to-r from-background to-transparent lg:hidden"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-linear-to-l from-background to-transparent lg:hidden"
      />
      <div
        ref={scrollerRef}
        className="-mx-5 flex gap-2 overflow-x-auto px-5 pr-8 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pr-0 [&::-webkit-scrollbar]:hidden"
      >
        {PRACTICE_TOOLS.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            aria-current={tool.href === current ? "page" : undefined}
            className={cn(
              "flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              tool.href === current
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground",
            )}
          >
            <tool.icon className="size-4 shrink-0" />
            {tool.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
