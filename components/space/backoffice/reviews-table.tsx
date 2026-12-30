"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, UserCheck } from "lucide-react";
import { formatDate, humanize } from "@/lib/format";
import { DataTable, TitleCell } from "@/components/space/datatable-10/data-table";
import { StatusBadge } from "@/components/space/kit/page";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";

export type ReviewRow = { id: string; name: string; code: string; title: string; company: string; decision: string; submittedAt: string | null; reviewedAt: string | null; clientNote: string | null };

export function ReviewsTable({ reviews }: { reviews: ReviewRow[] }) {
  const [query, setQuery] = useState("");
  const [decision, setDecision] = useState("all");
  const q = query.trim().toLowerCase();
  const rows = reviews.filter((r) => (decision === "all" || r.decision === decision) && (!q || `${r.name} ${r.code} ${r.title} ${r.company}`.toLowerCase().includes(q)));
  return (
    <DataTable
      id="staff-reviews"
      title="Submitted candidates"
      description="Employer decisions on candidates you submitted."
      rows={rows}
      empty="No reviews match."
      toolbar={
        <>
          <SearchInput value={query} onChange={setQuery} label="Search reviews" />
          <PillTabs label="Decision" value={decision} onChange={setDecision} items={["all", "pending", "yes", "no"].map((d) => ({ value: d, label: humanize(d) }))} />
        </>
      }
      columns={[
        { id: "candidate", header: "Candidate", cell: (r) => <Link href={`/staff/reviews/${r.id}`}><TitleCell icon={UserCheck} title={r.name} subtitle={r.code} /></Link> },
        { id: "role", header: "Role", cell: (r) => <div><p className="text-sm font-medium">{r.title}</p><p className="text-xs text-muted-foreground">{r.company}</p></div> },
        { id: "decision", header: "Decision", cell: (r) => <StatusBadge status={r.decision} /> },
        { id: "submitted", header: "Submitted", cell: (r) => formatDate(r.submittedAt) },
        { id: "reviewed", header: "Reviewed", cell: (r) => formatDate(r.reviewedAt) },
        { id: "note", header: "Employer note", cell: (r) => <span className="block max-w-56 wrap-break-word text-muted-foreground max-lg:max-w-36">{r.clientNote ?? "—"}</span> },
        { id: "action", header: "Action", cell: (r) => <Link href={`/staff/reviews/${r.id}`} aria-label={`Open review for ${r.name}`} className="inline-flex size-11 items-center justify-center lg:size-8"><Eye size={16} /></Link> },
      ]}
    />
  );
}
