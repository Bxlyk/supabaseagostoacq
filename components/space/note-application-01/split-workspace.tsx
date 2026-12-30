"use client";

import { useState, type ReactNode } from "react";
import { Menu, SearchIcon } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type Tone = "primary" | "red" | "blue" | "amber" | "teal";

export const toneClasses: Record<Tone, string> = {
  primary: "bg-primary/5! text-primary border border-primary/20 focus-visible:border-primary/20",
  red: "bg-red-500/5! text-primary border border-red-500/20 focus-visible:border-red-500/20",
  blue: "bg-blue-500/5! text-primary border border-blue-500/20 focus-visible:border-blue-500/20",
  amber: "bg-amber-300/5! text-primary border border-amber-300/20 focus-visible:border-amber-300/20",
  teal: "bg-teal-400/5! text-primary border border-teal-400/20 focus-visible:border-teal-400/20",
};

export const dotClasses: Record<Tone, string> = {
  primary: "bg-primary",
  red: "bg-red-500",
  blue: "bg-blue-500",
  amber: "bg-amber-300",
  teal: "bg-teal-400",
};

export type WorkspaceItem = { id: string; title: string; meta: ReactNode; badge?: ReactNode; tone: Tone };

/** List + editor layout promoted from Space `note-application-01`. */
export function SplitWorkspace({
  items,
  selectedId,
  onSelect,
  listTitle,
  searchLabel,
  title,
  actions,
  children,
}: {
  items: WorkspaceItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  listTitle: string;
  searchLabel: string;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const filtered = items.filter((item) => item.title.toLowerCase().includes(search.toLowerCase()));

  const list = (
    <div className="flex h-full w-80 max-w-full flex-col overflow-hidden border-e border-border py-6 lg:max-h-[48rem]">
      <div className="shrink-0 px-6">
        <div className="relative w-full">
          <SearchIcon size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-11 rounded-full pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchLabel} aria-label={searchLabel} />
        </div>
        <h2 className="mt-6 text-base font-semibold">{listTitle}</h2>
      </div>
      <ScrollArea className="mt-4 min-h-0 flex-1 px-6">
        <div className="flex flex-col gap-3 pe-2">
          {filtered.length ? (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={selectedId === item.id ? "true" : undefined}
                onClick={() => {
                  onSelect(item.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex min-h-11 cursor-pointer flex-col gap-2 rounded-2xl p-4 text-left transition-colors",
                  toneClasses[item.tone],
                  selectedId === item.id ? "ring-2 ring-foreground/20" : "opacity-90 hover:opacity-100",
                )}
              >
                <span className="w-full truncate text-base font-medium text-foreground">{item.title}</span>
                <span className="flex w-full items-center justify-between gap-2 text-xs">
                  <span className="truncate">{item.meta}</span>
                  {item.badge}
                </span>
              </button>
            ))
          ) : (
            <Alert variant="destructive">
              <AlertTitle>Nothing found</AlertTitle>
            </Alert>
          )}
        </div>
      </ScrollArea>
    </div>
  );

  return (
    <Card className="w-full overflow-hidden rounded-3xl bg-background py-0">
      <div className="flex min-h-150">
        <div>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetContent side="left" showCloseButton={false} className="block h-full w-full max-w-80 sm:max-w-80 lg:z-0 lg:hidden">
              <SheetTitle className="sr-only">{listTitle}</SheetTitle>
              {list}
            </SheetContent>
          </Sheet>
          <div className="hidden h-full w-full lg:block">{list}</div>
        </div>
        <div className="w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Button type="button" variant="ghost" aria-label={listTitle} onClick={() => setOpen(true)} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border p-0 lg:hidden">
                <Menu size={18} />
              </Button>
              <h2 className="truncate text-base font-semibold">{title}</h2>
            </div>
            {actions}
          </div>
          <div className="p-4 sm:p-6">{children}</div>
        </div>
      </div>
    </Card>
  );
}
