import Link from "next/link";
import { PRACTICE_TOOLS } from "@/lib/seeker/tools";
import { cn } from "@/lib/utils";

export function PracticeNav({ current }: { current: string }) {
  if (PRACTICE_TOOLS.length < 2) return null;
  return (
    <nav aria-label="Practice tools" className="flex flex-wrap gap-2 pb-1">
      {PRACTICE_TOOLS.map((tool) => (
        <Link
          key={tool.href}
          href={tool.href}
          aria-current={tool.href === current ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors",
            tool.href === current ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground",
          )}
        >
          <tool.icon className="size-4 shrink-0" />
          {tool.label}
        </Link>
      ))}
    </nav>
  );
}
