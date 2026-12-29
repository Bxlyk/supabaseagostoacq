"use client";

import { Fragment, useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

const SPRING = { type: "spring", bounce: 0.2, duration: 0.5 } as const;

export type FilterGroup = { id: string; label: string; options: { value: string; label: string; count?: number }[] };
export type FilterState = Record<string, string[]>;

export function matchesFilter(state: FilterState, id: string, value: string | null | undefined) {
  const picked = state[id] ?? [];
  return picked.length === 0 || picked.includes(value ?? "");
}

/** Favorite Space `dropdown-menu-09` Filters for any list. */
export function FilterMenu({ groups, value, onChange, resultCount }: { groups: FilterGroup[]; value: FilterState; onChange: (v: FilterState) => void; resultCount: number }) {
  const [open, setOpen] = useState(false);
  const uid = useId();
  const activeCount = Object.values(value).reduce((n, list) => n + list.length, 0);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggle = (group: string, option: string) => {
    const current = value[group] ?? [];
    onChange({ ...value, [group]: current.includes(option) ? current.filter((o) => o !== option) : [...current, option] });
  };

  return (
    <div style={{ borderRadius: open ? 24 : 9999 }} className={cn("relative overflow-hidden border border-border bg-background", open ? "w-full sm:w-80" : "w-44")}>
      {!open ? (
        <Button
          variant="ghost"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="h-auto w-full cursor-pointer justify-between gap-3 rounded-full px-4 py-2.5 hover:bg-transparent"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="size-4" />
            <span className="text-sm font-semibold">Filters</span>
          </span>
          <span className="flex items-center gap-2">
            {activeCount > 0 && <Badge>{activeCount}</Badge>}
            <ChevronDown className="size-4 text-muted-foreground" />
          </span>
        </Button>
      ) : (
        <div>
          <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <p className="text-base font-semibold text-foreground">Filters</p>
              {activeCount > 0 && <Badge>{activeCount}</Badge>}
            </div>
            <Button variant="ghost" size="icon" className="cursor-pointer" onClick={() => setOpen(false)}>
              <ChevronUp className="size-4" />
              <span className="sr-only">Close filters</span>
            </Button>
          </div>
          <Separator />
          <ScrollArea className="**:data-[slot=scroll-area-viewport]:max-h-80">
            <div className="flex flex-col gap-5 p-4 sm:p-5">
              {groups.map((group, gi) => (
                <Fragment key={group.id}>
                  {gi > 0 && <Separator />}
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.05 * (gi + 1) }} className="flex flex-col gap-3">
                    <Label>{group.label}</Label>
                    <div className="grid grid-cols-1 gap-2">
                      {group.options.map((option) => {
                        const checked = (value[group.id] ?? []).includes(option.value);
                        const id = `${uid}-${group.id}-${option.value}`;
                        return (
                          <div key={option.value} className={cn("flex items-center gap-2 rounded-lg border border-border px-3 transition-colors", checked && "bg-accent")}>
                            <Checkbox id={id} checked={checked} onCheckedChange={() => toggle(group.id, option.value)} className="cursor-pointer" />
                            <Label htmlFor={id} className="flex-1 cursor-pointer justify-between py-2.5">
                              {option.label}
                              {option.count != null && <span className="text-xs font-normal text-muted-foreground">{option.count}</span>}
                            </Label>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                </Fragment>
              ))}
            </div>
          </ScrollArea>
          <Separator />
          <div className="flex items-center gap-2 p-3 sm:px-5">
            <Button variant="outline" className="cursor-pointer rounded-full" disabled={activeCount === 0} onClick={() => onChange({})}>
              Reset
            </Button>
            <Button className="flex-1 cursor-pointer rounded-full" disabled={resultCount === 0} onClick={() => setOpen(false)}>
              {resultCount === 0 ? (
                "No results"
              ) : (
                <span className="flex items-center gap-1">
                  Show
                  <span className="relative inline-flex overflow-hidden">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={resultCount} initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }} transition={{ duration: 0.15 }}>
                        {resultCount}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  {resultCount === 1 ? "result" : "results"}
                </span>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
