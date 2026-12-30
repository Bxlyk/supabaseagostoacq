"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/space/datatable-10/data-table";
import { SearchInput } from "@/components/space/kit/toolbar";
import { cn } from "@/lib/utils";

export type ReportCell = { text: string; href: string | null };

export function CsvLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} download aria-label={`Export ${label} CSV`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full px-3")}>
      <Download /> CSV
    </a>
  );
}

export function ReportTable({ id, title, description, columns, rows, csv }: { id: string; title: string; description: string; columns: { key: string; label: string }[]; rows: ReportCell[][]; csv: string }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const data = rows.map((cells, i) => ({ id: String(i), cells })).filter((r) => !q || r.cells.some((c) => c.text.toLowerCase().includes(q)));
  return (
    <DataTable<{ id: string; cells: ReportCell[] }>
      id={`report-${id}`}
      title={title}
      description={description}
      rows={data}
      pageSize={10}
      empty="No records in this range."
      action={<CsvLink href={csv} label={title} />}
      toolbar={rows.length > 5 ? <SearchInput value={query} onChange={setQuery} label={`Search ${title.toLowerCase()}`} /> : undefined}
      columns={columns.map((col, i) => ({
        id: col.key,
        header: col.label,
        cell: (r) => {
          const cell = r.cells[i];
          return cell.href ? (
            <Link href={cell.href} className="font-medium text-brand hover:underline">
              {cell.text}
            </Link>
          ) : (
            <span className="whitespace-nowrap max-lg:whitespace-normal max-lg:wrap-break-word">{cell.text}</span>
          );
        },
      }))}
    />
  );
}

export function RangePicker({ from, to, base }: { from: string; to: string; base: string }) {
  const router = useRouter();
  const all = from === "all";
  const [start, setStart] = useState(all ? "" : from);
  const [end, setEnd] = useState(all ? "" : to);
  const go = (f: string, t: string) => {
    const s = new URLSearchParams(base);
    s.set("from", f);
    s.set("to", t);
    router.push(`/admin/reports?${s.toString()}`);
  };
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (start && end) go(start, end);
      }}
    >
      <Input type="date" aria-label="From" value={start} onChange={(e) => setStart(e.target.value)} className="h-11 w-36 rounded-full bg-background" />
      <span className="text-sm text-muted-foreground">to</span>
      <Input type="date" aria-label="To" value={end} onChange={(e) => setEnd(e.target.value)} className="h-11 w-36 rounded-full bg-background" />
      <Button type="submit" variant="outline" disabled={!start || !end} className="h-11 cursor-pointer rounded-full px-4">
        Apply
      </Button>
      <Button type="button" variant={all ? "default" : "ghost"} onClick={() => go("all", "all")} className="h-11 cursor-pointer rounded-full px-4">
        All time
      </Button>
    </form>
  );
}
