"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SearchInput({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={`${label}...`} aria-label={label} className="h-11 rounded-full bg-background pl-9" />
    </div>
  );
}

export function PillTabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <Button
            key={item.value}
            type="button"
            variant={active ? "default" : "outline"}
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className={cn("h-11 shrink-0 cursor-pointer snap-start rounded-full px-4 text-sm font-medium", !active && "bg-background text-muted-foreground hover:text-foreground")}
          >
            {item.label}
            {item.count != null && <span className="num text-xs opacity-70">{item.count}</span>}
          </Button>
        );
      })}
    </div>
  );
}
