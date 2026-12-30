"use client";

import { useState } from "react";
import Link from "next/link";
import { Briefcase, Eye } from "lucide-react";
import { exportJobOrdersCsv } from "@/lib/actions/exports";
import { formatDate, formatPay, humanize } from "@/lib/format";
import { isOpenJobOrder, URGENCIES } from "@/lib/job-orders";
import { CsvButton } from "@/components/space/backoffice/csv-button";
import { DataTable, PersonCell, ProgressCell, TitleCell } from "@/components/space/datatable-10/data-table";
import { FilterMenu, matchesFilter, type FilterState } from "@/components/space/dropdown-menu-09/filter-menu";
import { StatusBadge } from "@/components/space/kit/page";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";

export type StaffJobOrder = {
  id: string;
  title: string;
  company: string;
  jobType: string | null;
  status: string;
  urgency: string | null;
  openings: number;
  filled: number;
  payMin: number | null;
  payMax: number | null;
  payPeriod: string | null;
  assignee: string | null;
  createdAt: string | null;
  applicants: number;
};

export function JobOrdersTable({ orders }: { orders: StaffJobOrder[] }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"open" | "all">("open");
  const [filters, setFilters] = useState<FilterState>({});
  const q = query.trim().toLowerCase();
  const rows = orders.filter(
    (o) =>
      (view === "all" || isOpenJobOrder(o.status)) &&
      (!q || `${o.title} ${o.company}`.toLowerCase().includes(q)) &&
      matchesFilter(filters, "status", o.status) &&
      matchesFilter(filters, "urgency", o.urgency),
  );
  const statuses = [...new Set(orders.map((o) => o.status))];
  return (
    <DataTable
      id="staff-job-orders"
      title="Job orders"
      description="Drag column headers to reorder."
      rows={rows}
      empty="No job orders match."
      action={<CsvButton load={() => exportJobOrdersCsv()} />}
      toolbar={
        <>
          <SearchInput value={query} onChange={setQuery} label="Search roles or clients" />
          <PillTabs label="View" value={view} onChange={setView} items={[{ value: "open", label: "Open" }, { value: "all", label: "All" }]} />
          <FilterMenu
            value={filters}
            onChange={setFilters}
            resultCount={rows.length}
            groups={[
              { id: "status", label: "Status", options: statuses.map((s) => ({ value: s, label: humanize(s), count: orders.filter((o) => o.status === s).length })) },
              { id: "urgency", label: "Urgency", options: URGENCIES.map((u) => ({ value: u, label: humanize(u), count: orders.filter((o) => o.urgency === u).length })) },
            ]}
          />
        </>
      }
      columns={[
        { id: "role", header: "Role", cell: (o) => <Link href={`/staff/job-orders/${o.id}`}><TitleCell icon={Briefcase} title={o.title} subtitle={`${o.company} · ${formatDate(o.createdAt)}`} /></Link> },
        { id: "status", header: "Status", cell: (o) => <span className="flex gap-1"><StatusBadge status={o.status} />{o.urgency === "urgent" && <StatusBadge status="urgent" />}</span> },
        { id: "pay", header: "Pay", cell: (o) => <span className="text-sm">{formatPay(o.payMin, o.payMax, o.payPeriod)}</span> },
        { id: "applicants", header: "Applicants", cell: (o) => <span className="num">{o.applicants}</span> },
        { id: "assignee", header: "Recruiter", cell: (o) => (o.assignee ? <PersonCell name={o.assignee} /> : <span className="text-muted-foreground">Unassigned</span>) },
        { id: "filled", header: "Filled", cell: (o) => <ProgressCell value={(o.filled / Math.max(1, o.openings)) * 100} label={`${o.filled} of ${o.openings}`} /> },
        {
          id: "action",
          header: "Action",
          cell: (o) => (
            <Link href={`/staff/job-orders/${o.id}`} aria-label={`Open ${o.title}`} className="inline-flex size-11 items-center justify-center hover:text-foreground/70 lg:size-8">
              <Eye size={16} />
            </Link>
          ),
        },
      ]}
    />
  );
}
