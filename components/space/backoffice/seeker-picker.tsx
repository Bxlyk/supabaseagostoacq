"use client";

import { useEffect, useState } from "react";
import { findSeekers } from "@/lib/actions/pickers";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type SeekerChoice = { id: string; name: string; candidateCode: string | null };

/** Searchable seeker list for staff dialogs. */
export function SeekerPicker({ value, onChange, label = "Candidate" }: { value: SeekerChoice | null; onChange: (s: SeekerChoice) => void; label?: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SeekerChoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      const found = await findSeekers(query);
      if (!live) return;
      if (found.ok) {
        setError(null);
        setResults(found.data.map((p) => ({ id: p.id, name: p.name, candidateCode: p.candidateCode })));
      } else setError(found.error);
    }, query ? 250 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="seeker-search">{label}</Label>
      <Input id="seeker-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or code" className="h-10" />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <ul role="listbox" aria-label={label} className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-xl border p-1">
        {results === null && !error && <li className="p-2 text-sm text-muted-foreground">Searching…</li>}
        {results?.length === 0 && <li className="p-2 text-sm text-muted-foreground">No candidates found.</li>}
        {results?.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              role="option"
              aria-selected={value?.id === s.id}
              onClick={() => onChange(s)}
              className={cn("flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted", value?.id === s.id && "bg-primary text-primary-foreground hover:bg-primary")}
            >
              <span className="truncate">{s.name}</span>
              <span className="num text-xs opacity-70">{s.candidateCode}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
