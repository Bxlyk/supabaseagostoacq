"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Circle } from "lucide-react";
import { setChecklistItem } from "@/lib/actions/seeker-tools";
import type { ChecklistItem } from "@/lib/seeker/home-data";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

const ACTIONS: Record<string, { href: string; label: string; body: string }> = {
  target_role: { href: "/app/settings", label: "Edit profile", body: "Set the role you want so matches stay relevant." },
  resume_score: { href: "/app/resumes", label: "Open resume", body: "Resume builder · about 10 min" },
  apply_five: { href: "/app/jobs", label: "See jobs", body: "Apply to matched roles from the job board." },
  networking: { href: "/app/networking", label: "Open networking", body: "Applied recently · draft a message" },
  mock_interview: { href: "/app/practice", label: "Start practice", body: "Mock interview · 6 questions" },
  negotiate: { href: "/app/chat", label: "Chat with Bria", body: "Talk through an offer with Bria." },
};

/** Next steps from the seeker's search-plan checklist, laid out like the Homely samples. */
export function SearchPlanChecklist({ items }: { items: ChecklistItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? items : items.slice(0, 4);

  const toggle = (key: string, done: boolean) => {
    startTransition(async () => {
      const result = await setChecklistItem(key, done);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  };

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border p-8 text-center text-muted-foreground">
        Your next steps will show up here once your search plan is ready.
      </div>
    );
  }

  return (
    <section className="flex w-full flex-col gap-3 lg:gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Next steps</h2>
        {items.length > 4 && (
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="min-h-11 text-sm font-medium text-mint-ink hover:underline"
          >
            {showAll ? "Show less" : "See all"}
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-3 lg:gap-2">
        {visible.map((item) => {
          const meta = ACTIONS[item.key] ?? { href: "/app", label: "Open", body: "Keep going on this step." };
          return (
            <li
              key={item.key}
              className={cn(
                "flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 lg:py-2",
                item.done && "bg-accent/60",
              )}
            >
              <button
                type="button"
                disabled={pending}
                onClick={() => toggle(item.key, !item.done)}
                aria-label={item.done ? `Mark ${item.label} as to do` : `Mark ${item.label} as done`}
                className="flex size-11 shrink-0 items-center justify-center rounded-full"
              >
                {item.done ? (
                  <span className="flex size-6 items-center justify-center rounded-full bg-mint text-mint-foreground">
                    <Check className="size-3.5" strokeWidth={2.5} />
                  </span>
                ) : (
                  <Circle className="size-6 text-muted-foreground/40" strokeWidth={1.75} />
                )}
              </button>
              <Link href={meta.href} className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className={cn("block font-medium", item.done && "text-muted-foreground line-through")}>{item.label}</span>
                  <span className="block text-sm text-muted-foreground">{meta.body}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
