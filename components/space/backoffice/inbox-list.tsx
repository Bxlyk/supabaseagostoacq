"use client";

import { useState } from "react";
import Link from "next/link";
import { assignThread } from "@/lib/actions/messages";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AssigneePicker, type Teammate } from "@/components/space/combobox-11/assignee-picker";
import { FilterMenu, matchesFilter, type FilterState } from "@/components/space/dropdown-menu-09/filter-menu";
import { useAction } from "@/components/space/kit/actions";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";
import { initialsOf } from "@/components/space/portal-shell/nav-icons";

export type InboxThread = {
  id: string;
  kind: string;
  label: string;
  code: string | null;
  preview: string | null;
  lastAt: string | null;
  fromOwner: boolean;
  awaiting: boolean;
  unread: number;
  assigneeId: string | null;
  assignee: string | null;
};

type View = "all" | "awaiting" | "mine";

export function InboxList({ threads, activeId, me }: { threads: InboxThread[]; activeId?: string; me: string }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");
  const [filters, setFilters] = useState<FilterState>({});
  const q = query.trim().toLowerCase();
  const inView = (t: InboxThread, v: View) => v === "all" || (v === "awaiting" ? t.awaiting : t.assigneeId === me);
  const shown = threads.filter((t) => inView(t, view) && matchesFilter(filters, "kind", t.kind) && (!q || `${t.label} ${t.code ?? ""} ${t.preview ?? ""}`.toLowerCase().includes(q)));
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-card">
      <div className="flex flex-col gap-3 border-b p-4">
        <div className="flex items-start gap-2">
          <SearchInput value={query} onChange={setQuery} label="Search" className="min-w-0 flex-1 sm:w-auto" />
          <FilterMenu
            value={filters}
            onChange={setFilters}
            resultCount={shown.length}
            groups={[{ id: "kind", label: "From", options: [{ value: "seeker_bria", label: "Seekers" }, { value: "client_bria", label: "Employers" }] }]}
          />
        </div>
        <PillTabs
          label="Show"
          value={view}
          onChange={setView}
          items={[
            { value: "all", label: "All" },
            { value: "awaiting", label: "Waiting", count: threads.filter((t) => t.awaiting).length },
            { value: "mine", label: "Mine", count: threads.filter((t) => t.assigneeId === me).length },
          ]}
        />
      </div>
      <ScrollArea className="h-[min(36rem,65svh)]">
        <ul>
          {shown.length === 0 && <li className="p-5 text-sm text-muted-foreground">No conversations match.</li>}
          {shown.map((t) => (
            <li key={t.id}>
              <Link
                href={`/staff/messages/${t.id}`}
                aria-current={t.id === activeId ? "page" : undefined}
                className={cn("mb-0.5 flex gap-3 px-4 py-4 hover:bg-primary/5", t.id === activeId && "bg-primary/5")}
              >
                <div className="relative shrink-0">
                  <Avatar className="size-11">
                    <AvatarFallback className={t.kind === "client_bria" ? "bg-brand/10 text-brand" : "bg-mint/10 text-[#04855f]"}>{initialsOf(t.label, t.label)}</AvatarFallback>
                  </Avatar>
                  {t.unread > 0 && (
                    <Badge aria-label={`${t.unread} unread`} className="absolute -top-1.5 -right-1.5 h-5 min-w-5 rounded-full border-2 border-background bg-orange-400 px-1 text-xs text-white tabular-nums">
                      {t.unread > 99 ? "99+" : t.unread}
                    </Badge>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-medium">{t.label}</p>
                    {t.awaiting && <span className="shrink-0 text-[11px] font-medium text-[#9a6200]">Waiting</span>}
                  </div>
                  <p className="line-clamp-1 text-sm text-muted-foreground">{t.preview ? `${t.fromOwner ? "" : "Agosto: "}${t.preview}` : "No messages yet"}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {[t.code ?? "Employer", t.lastAt ? formatDateTime(t.lastAt) : null, t.assignee ?? "Unassigned"].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}

export function ThreadAssignee({ threadId, value, staff }: { threadId: string; value: string | null; staff: Teammate[] }) {
  const { pending, run } = useAction();
  return (
    <AssigneePicker
      hideLabel
      className="w-52"
      people={staff}
      value={value}
      disabled={pending}
      onChange={(id) => run(() => assignThread(threadId, id), { success: id ? "Conversation assigned." : "Conversation unassigned." })}
    />
  );
}
