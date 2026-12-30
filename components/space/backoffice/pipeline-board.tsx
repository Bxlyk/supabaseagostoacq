"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarCheck, CircleCheck, Eye, FileSignature, Inbox, MessageSquare } from "lucide-react";
import { setApplicationStatus } from "@/lib/actions/applications";
import { formatDate, humanize } from "@/lib/format";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Kanban, type KanbanColumnDef } from "@/components/space/backoffice/kanban";
import { FilterMenu, matchesFilter, type FilterState } from "@/components/space/dropdown-menu-09/filter-menu";
import { useAction } from "@/components/space/kit/actions";
import { StatusBadge } from "@/components/space/kit/page";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";
import { initialsOf } from "@/components/space/portal-shell/nav-icons";

export type PipelineCard = {
  id: string;
  name: string;
  code: string;
  title: string;
  company: string;
  jobOrderId: string;
  status: string;
  appliedAt: string | null;
  match: number | null;
  decision: string | null;
  hasNote: boolean;
};

const COLUMNS: KanbanColumnDef[] = [
  { id: "applied", title: "Applied", icon: Inbox, iconClassName: "text-chart-3" },
  { id: "reviewing", title: "Reviewing", icon: Eye, iconClassName: "text-brand" },
  { id: "interview", title: "Interview", icon: CalendarCheck, iconClassName: "text-chart-4" },
  { id: "offer", title: "Offer", icon: FileSignature, iconClassName: "text-sky-500" },
  { id: "hired", title: "Hired", icon: CircleCheck, iconClassName: "text-mint-ink", droppable: false },
];

export function PipelineBoard({ cards, initialJob }: { cards: PipelineCard[]; initialJob?: string }) {
  const { run } = useAction();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"active" | "closed">("active");
  const [filters, setFilters] = useState<FilterState>(initialJob ? { job: [initialJob] } : {});
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [seen, setSeen] = useState(cards);
  if (seen !== cards) {
    setSeen(cards);
    setMoved({});
  }
  const q = query.trim().toLowerCase();
  const shown = cards
    .map((c) => ({ ...c, status: moved[c.id] ?? c.status }))
    .filter((c) => (!q || `${c.name} ${c.code} ${c.title} ${c.company}`.toLowerCase().includes(q)) && matchesFilter(filters, "job", c.jobOrderId));
  const closed = shown.filter((c) => c.status === "declined" || c.status === "withdrawn");
  const jobs = [...new Map(cards.map((c) => [c.jobOrderId, `${c.title} · ${c.company}`])).entries()];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <SearchInput value={query} onChange={setQuery} label="Search candidates" />
        <PillTabs label="View" value={view} onChange={setView} items={[{ value: "active", label: "Active" }, { value: "closed", label: "Closed", count: closed.length }]} />
        <FilterMenu value={filters} onChange={setFilters} resultCount={shown.length} groups={[{ id: "job", label: "Job order", options: jobs.map(([value, label]) => ({ value, label })) }]} />
      </div>
      {view === "active" ? (
        <Kanban
          columns={COLUMNS}
          items={shown}
          columnOf={(c) => c.status}
          labelOf={(c) => c.name}
          className="xl:grid-cols-5"
          onMove={(c, to) => {
            setMoved((m) => ({ ...m, [c.id]: to }));
            run(
              async () => {
                const r = await setApplicationStatus(c.id, to);
                if (!r.ok) setMoved((m) => ({ ...m, [c.id]: c.status }));
                return r;
              },
              { success: `${c.name} moved to ${humanize(to)}.` },
            );
          }}
          render={(c) => (
            <Link href={`/staff/pipeline/${c.id}`} className="flex flex-col gap-3">
              <div className="flex items-center gap-2 pr-5">
                <span className="font-mono text-xs text-muted-foreground">{c.code}</span>
                {c.match != null && <Badge variant="outline" className="num">{c.match}%</Badge>}
              </div>
              <p className="text-sm leading-snug font-medium">{c.name}</p>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary" className="font-normal">{c.title}</Badge>
                <Badge variant="outline" className="font-normal">{c.company}</Badge>
              </div>
              <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {c.decision ? <StatusBadge status={c.decision} label={`Employer: ${humanize(c.decision)}`} /> : <span>Not submitted</span>}
                  {c.hasNote && <MessageSquare className="size-3.5" aria-label="Has staff note" />}
                  <span>{formatDate(c.appliedAt)}</span>
                </div>
                <Avatar className="size-6">
                  <AvatarFallback className="text-[10px]">{initialsOf(c.name, c.name)}</AvatarFallback>
                </Avatar>
              </div>
            </Link>
          )}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {closed.length === 0 && <li className="text-sm text-muted-foreground">No closed applications.</li>}
          {closed.map((c) => (
            <li key={c.id}>
              <Link href={`/staff/pipeline/${c.id}`} className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
                <span className="min-w-0">
                  <span className="block wrap-break-word text-sm font-medium">{c.name} · {c.code}</span>
                  <span className="block wrap-break-word text-xs text-muted-foreground">{c.title} · {c.company}</span>
                </span>
                <StatusBadge status={c.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
