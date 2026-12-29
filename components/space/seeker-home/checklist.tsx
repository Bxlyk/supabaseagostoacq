"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheckIcon, CircleIcon } from "lucide-react";
import { setChecklistItem } from "@/lib/actions/seeker-tools";
import type { ChecklistItem } from "@/lib/seeker/home-data";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

const ACTIONS: Record<string, { href: string; label: string; body: string }> = {
  target_role: { href: "/app/settings", label: "Edit profile", body: "Set the role you want so matches stay relevant." },
  resume_score: { href: "/app/resumes", label: "Open resume", body: "Upload or build a resume and get a score." },
  apply_five: { href: "/app/jobs", label: "See jobs", body: "Apply to matched roles from the job board." },
  networking: { href: "/app/practice", label: "Practice", body: "Outreach tools land with Practice. Keep going on applications meanwhile." },
  mock_interview: { href: "/app/practice", label: "Start practice", body: "Run a mock interview before the real one." },
  negotiate: { href: "/app/chat", label: "Chat with Bria", body: "Talk through an offer with Bria." },
};

/** Next steps from Space `accordion-10`, wired to the seeker's search-plan checklist. */
export function SearchPlanChecklist({ items }: { items: ChecklistItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const firstOpen = items.find((item) => !item.done)?.key;
  const [open, setOpen] = useState<string[]>(firstOpen ? [firstOpen] : []);
  const doneCount = items.filter((item) => item.done).length;
  const percent = items.length ? Math.round((doneCount / items.length) * 100) : 0;

  const toggle = (key: string, done: boolean) => {
    startTransition(async () => {
      const result = await setChecklistItem(key, done);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const next = items.find((item) => item.key !== key && !item.done);
      setOpen(next ? [next.key] : []);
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
    <div className="w-full rounded-3xl border border-border bg-background">
      <div className="flex flex-col gap-3 border-b border-border p-5">
        <div className="flex items-center justify-between">
          <p className="text-base font-semibold">Next steps</p>
          <span className="num text-sm text-muted-foreground">
            {doneCount} of {items.length} done
          </span>
        </div>
        <Progress value={percent} aria-label="Search plan progress" />
      </div>
      <Accordion value={open} onValueChange={(value) => setOpen(value as string[])} className="px-5">
        {items.map((item) => {
          const meta = ACTIONS[item.key] ?? { href: "/app", label: "Open", body: "Keep going on this step." };
          return (
            <AccordionItem key={item.key} value={item.key}>
              <AccordionTrigger className="cursor-pointer items-center py-4 hover:no-underline">
                <span className="flex items-center gap-3">
                  {item.done ? (
                    <CircleCheckIcon className="size-5 text-teal-400" aria-label="Done" />
                  ) : (
                    <CircleIcon className="size-5 text-muted-foreground/50" aria-label="To do" />
                  )}
                  <span className={cn("text-sm font-medium", item.done && "text-muted-foreground line-through")}>
                    {item.label}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="flex flex-col gap-3 pb-4 pl-8">
                <p className="text-muted-foreground">{meta.body}</p>
                <div className="flex gap-2">
                  <Button size="sm" nativeButton={false} className="cursor-pointer rounded-full" render={<Link href={meta.href} />}>
                    {meta.label}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => toggle(item.key, !item.done)}
                    className="cursor-pointer"
                  >
                    {item.done ? "Mark as to do" : "Mark as done"}
                  </Button>
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
