"use client";

import { useState } from "react";
import { ChevronsUpDownIcon, UserRoundXIcon } from "lucide-react";
import { humanize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { initialsOf } from "@/components/space/portal-shell/nav-icons";

const TINTS = ["bg-orange-400/15 text-orange-700", "bg-blue-500/15 text-blue-700", "bg-teal-400/15 text-teal-700", "bg-sky-400/15 text-sky-700", "bg-amber-300/20 text-amber-800"];

export type Teammate = { id: string; name: string; role: string };

/** Favorite Space `combobox-11` assignee picker. */
export function AssigneePicker({
  people,
  value,
  onChange,
  label = "Assignee",
  hideLabel,
  disabled,
  className,
}: {
  people: Teammate[];
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const list = people.map((p, i) => ({ ...p, tint: TINTS[i % TINTS.length] }));
  const selected = list.find((p) => p.id === value);
  const choose = (next: string | null) => {
    setOpen(false);
    if (next !== value) onChange(next);
  };
  const face = (p: (typeof list)[number]) => (
    <Avatar className="size-6">
      <AvatarFallback className={cn("text-xs font-medium", p.tint)}>{initialsOf(p.name, p.name)}</AvatarFallback>
    </Avatar>
  );
  return (
    <div className={cn("flex w-full max-w-xs flex-col gap-2", className)}>
      {!hideLabel && <p className="text-sm font-medium text-foreground">{label}</p>}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button type="button" variant="outline" role="combobox" disabled={disabled} aria-expanded={open} aria-label={label} className="h-10 w-full cursor-pointer justify-between px-2 font-normal" />
          }
        >
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              {face(selected)}
              <span className="truncate text-foreground">{selected.name}</span>
            </span>
          ) : (
            <span className="flex items-center gap-2 px-1 text-muted-foreground">
              <UserRoundXIcon className="size-4" />
              Unassigned
            </span>
          )}
          <ChevronsUpDownIcon className="size-4 text-muted-foreground" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-0">
          <Command>
            <CommandInput placeholder="Search teammates" />
            <CommandList>
              <CommandEmpty>No teammate found.</CommandEmpty>
              <CommandGroup heading="Team">
                {list.map((p) => (
                  <CommandItem key={p.id} value={`${p.name} ${p.id}`} data-checked={p.id === value} onSelect={() => choose(p.id)}>
                    {face(p)}
                    <span className="flex flex-col">
                      <span>{p.name}</span>
                      <span className="text-xs text-muted-foreground">{humanize(p.role)}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
              <CommandGroup>
                <CommandItem value="unassigned" data-checked={!value} onSelect={() => choose(null)}>
                  <UserRoundXIcon className="text-muted-foreground" />
                  Unassigned
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
