"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const QUALIFICATIONS = ["Qualified", "Borderline", "Not yet qualified"] as const;
const SOURCES = [
  { id: "agosto", label: "Agosto" },
  { id: "external", label: "Outside listing" },
] as const;

const SPRING = { type: "spring", bounce: 0.2, duration: 0.5 } as const;

export type JobFilterState = {
  minMatch: number;
  qualifications: string[];
  sources: string[];
  savedOnly: boolean;
  remoteOnly: boolean;
  showHidden: boolean;
};

export const EMPTY_JOB_FILTERS: JobFilterState = {
  minMatch: 0,
  qualifications: [],
  sources: [],
  savedOnly: false,
  remoteOnly: false,
  showHidden: false,
};

export function jobFilterCount(filters: JobFilterState): number {
  return (
    (filters.minMatch > 0 ? 1 : 0) +
    filters.qualifications.length +
    filters.sources.length +
    (filters.savedOnly ? 1 : 0) +
    (filters.remoteOnly ? 1 : 0) +
    (filters.showHidden ? 1 : 0)
  );
}

/** Favorite Space `dropdown-menu-09` Filters, bound to the job board. */
export function JobFilters({
  filters,
  resultCount,
  qualificationCounts,
  sourceCounts,
  onChange,
}: {
  filters: JobFilterState;
  resultCount: number;
  qualificationCounts: Record<string, number>;
  sourceCounts: Record<string, number>;
  onChange: (next: JobFilterState) => void;
}) {
  const [open, setOpen] = useState(false);
  const activeCount = jobFilterCount(filters);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleList = (key: "qualifications" | "sources", name: string) => {
    const current = filters[key];
    onChange({
      ...filters,
      [key]: current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    });
  };

  return (
    <div className="flex w-full items-start justify-end">
      <div className="flex w-full max-w-sm justify-end">
        <div
          style={{ borderRadius: open ? 24 : 9999 }}
          className={cn("relative overflow-hidden border border-border bg-background", open ? "w-full" : "w-50")}
        >
          {!open ? (
            <div key="trigger">
              <Button
                variant="ghost"
                aria-expanded={open}
                onClick={() => setOpen(true)}
                className="h-auto w-full justify-between gap-3 rounded-full px-4 py-2.5 hover:bg-transparent dark:hover:bg-transparent cursor-pointer"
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
            </div>
          ) : (
            <div key="content">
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
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.05 }} className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                      <Label>Minimum match</Label>
                      <span className="text-sm tabular-nums text-muted-foreground">{filters.minMatch}%</span>
                    </div>
                    <Slider
                      min={0}
                      max={100}
                      step={5}
                      value={[filters.minMatch]}
                      className="**:data-[slot=slider-thumb]:cursor-pointer"
                      onValueChange={(value) =>
                        onChange({
                          ...filters,
                          minMatch: typeof value === "number" ? value : (value[0] ?? 0),
                        })
                      }
                    />
                  </motion.div>

                  <Separator />

                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.1 }} className="flex flex-col gap-3">
                    <Label>Qualification</Label>
                    <div className="grid grid-cols-1 gap-2">
                      {QUALIFICATIONS.map((name) => {
                        const checked = filters.qualifications.includes(name);
                        return (
                          <div
                            key={name}
                            className={cn("flex items-center gap-2 rounded-lg border border-border px-3 transition-colors", checked && " bg-accent")}
                          >
                            <Checkbox id={`filter-${name}`} checked={checked} onCheckedChange={() => toggleList("qualifications", name)} className="cursor-pointer" />
                            <Label htmlFor={`filter-${name}`} className="flex-1 cursor-pointer justify-between py-2.5">
                              {name}
                              <span className="text-xs font-normal text-muted-foreground">{qualificationCounts[name] ?? 0}</span>
                            </Label>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>

                  <Separator />

                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.15 }} className="flex flex-col gap-3">
                    <Label>Source</Label>
                    <div className="grid grid-cols-1 gap-2">
                      {SOURCES.map((source) => {
                        const checked = filters.sources.includes(source.id);
                        return (
                          <div
                            key={source.id}
                            className={cn("flex items-center gap-2 rounded-lg border border-border px-3 transition-colors", checked && " bg-accent")}
                          >
                            <Checkbox
                              id={`filter-source-${source.id}`}
                              checked={checked}
                              onCheckedChange={() => toggleList("sources", source.id)}
                              className="cursor-pointer"
                            />
                            <Label htmlFor={`filter-source-${source.id}`} className="flex-1 cursor-pointer justify-between py-2.5">
                              {source.label}
                              <span className="text-xs font-normal text-muted-foreground">{sourceCounts[source.id] ?? 0}</span>
                            </Label>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>

                  <Separator />

                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.2 }} className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <Label htmlFor="filter-saved">Saved only</Label>
                        <span className="text-xs text-muted-foreground">Show jobs you bookmarked</span>
                      </div>
                      <Switch id="filter-saved" checked={filters.savedOnly} onCheckedChange={(savedOnly) => onChange({ ...filters, savedOnly })} className="cursor-pointer" />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <Label htmlFor="filter-remote">Remote only</Label>
                        <span className="text-xs text-muted-foreground">Hide on-site and hybrid roles</span>
                      </div>
                      <Switch id="filter-remote" checked={filters.remoteOnly} onCheckedChange={(remoteOnly) => onChange({ ...filters, remoteOnly })} className="cursor-pointer" />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <Label htmlFor="filter-hidden">Show hidden</Label>
                        <span className="text-xs text-muted-foreground">Include jobs you hid from the board</span>
                      </div>
                      <Switch id="filter-hidden" checked={filters.showHidden} onCheckedChange={(showHidden) => onChange({ ...filters, showHidden })} className="cursor-pointer" />
                    </div>
                  </motion.div>
                </div>
              </ScrollArea>

              <Separator />

              <div className="flex items-center gap-2 p-3 sm:px-5">
                <Button variant="outline" className="rounded-full cursor-pointer" disabled={activeCount === 0} onClick={() => onChange(EMPTY_JOB_FILTERS)}>
                  Reset
                </Button>
                <Button className="flex-1 rounded-full cursor-pointer" disabled={resultCount === 0} onClick={() => setOpen(false)}>
                  {resultCount === 0 ? (
                    "No results"
                  ) : (
                    <span className="flex items-center gap-1">
                      Show
                      <span className="relative inline-flex overflow-hidden">
                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.span
                            key={resultCount}
                            initial={{ y: -12, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 12, opacity: 0 }}
                            transition={{ duration: 0.15 }}
                          >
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
      </div>
    </div>
  );
}
