"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Eye, Receipt, Search } from "lucide-react";
import { formatDate, formatMoney, humanize } from "@/lib/format";
import type { Invoice } from "@/lib/invoices";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { LinkButton } from "@/components/space/kit/link-button";
import { Detail } from "@/components/space/kit/page";

const STATUS_COLORS: Record<string, string> = {
  paid: "bg-teal-400/10 text-teal-700",
  sent: "bg-orange-400/10 text-orange-700",
  draft: "bg-muted text-muted-foreground",
  overdue: "bg-red-500/10 text-red-600",
  cancelled: "bg-muted text-muted-foreground",
};

export function InvoiceStatus({ status }: { status: string }) {
  return <Badge className={cn(STATUS_COLORS[status] ?? STATUS_COLORS.draft, "font-medium")}>{status === "sent" ? "Unpaid" : humanize(status)}</Badge>;
}

export function InvoiceLines({ invoice }: { invoice: Invoice }) {
  return (
    <div className="overflow-hidden rounded-md border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent!">
            <TableHead>Item</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoice.lines.length === 0 && (
            <TableRow>
              <TableCell className="whitespace-normal">{invoice.description ?? "Invoice total"}</TableCell>
              <TableCell className="text-right">{formatMoney(invoice.amount)}</TableCell>
            </TableRow>
          )}
          {invoice.lines.map((l, i) => (
            <TableRow key={i}>
              <TableCell className="whitespace-normal">
                <p className="font-medium">{l.description}</p>
                <p className="text-xs text-muted-foreground">
                  {[l.candidateCode, l.quantity != null && l.unitPrice != null ? `${l.quantity} × ${formatMoney(l.unitPrice)}` : null].filter(Boolean).join(" · ")}
                </p>
              </TableCell>
              <TableCell className="text-right">{formatMoney(l.amount)}</TableCell>
            </TableRow>
          ))}
          <TableRow className="hover:bg-transparent!">
            <TableCell className="font-semibold">Total</TableCell>
            <TableCell className="text-right font-semibold">{formatMoney(invoice.amount)}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}

export function InvoiceDialog({ invoice, onClose, jobHref, children }: { invoice: Invoice; onClose: () => void; jobHref?: string; children?: ReactNode }) {
  return (
    <FormDialog title={`Invoice ${invoice.number}`} description={invoice.description ?? humanize(invoice.type)} onClose={onClose}>
      <dl className="grid grid-cols-2 gap-4">
        <Detail label="Status">
          <InvoiceStatus status={invoice.status} />
        </Detail>
        <Detail label="Type">{humanize(invoice.type)}</Detail>
        <Detail label="Issued">{formatDate(invoice.issuedAt)}</Detail>
        <Detail label={invoice.paidAt ? "Paid" : "Due"}>{formatDate(invoice.paidAt ?? invoice.dueDate)}</Detail>
        {invoice.client && <Detail label="Client">{invoice.client}</Detail>}
        {invoice.jobTitle && <Detail label="Job order">{invoice.jobTitle}</Detail>}
        {invoice.candidateCode && <Detail label="Placement">{invoice.candidateCode}</Detail>}
      </dl>
      <InvoiceLines invoice={invoice} />
      {jobHref && invoice.jobOrderId && (
        <LinkButton href={`${jobHref}/${invoice.jobOrderId}`} variant="outline" className="w-fit">
          View job order
        </LinkButton>
      )}
      {children}
    </FormDialog>
  );
}

/** Promoted `table-02`: searchable, paginated invoice table. */
export function InvoiceTable({ invoices, jobHref, actions }: { invoices: Invoice[]; jobHref: string; actions?: (invoice: Invoice) => ReactNode }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = invoices.find((i) => i.id === openId);
  const statuses = ["All", ...new Set(invoices.map((i) => i.status))];
  const label = (v: string) => (v === "All" ? "All" : v === "sent" ? "Unpaid" : humanize(v));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter(
      (i) => (status === "All" || i.status === status) && (!q || `${i.number} ${i.description ?? ""} ${i.jobTitle ?? ""} ${i.candidateCode ?? ""} ${i.client ?? ""}`.toLowerCase().includes(q)),
    );
  }, [invoices, search, status]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = Math.min(page, totalPages);
  const shown = filtered.slice((current - 1) * perPage, current * perPage);

  return (
    <Card className="w-full min-w-0 gap-4 overflow-x-auto overflow-y-hidden rounded-3xl border-0 p-4 sm:gap-6 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <p>Show</p>
          <Select
            value={String(perPage)}
            onValueChange={(v) => {
              if (!v) return;
              setPerPage(Number(v));
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Rows per page" className="h-11 w-16 cursor-pointer rounded-full data-[size=default]:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="cursor-pointer">
              {["5", "10", "25"].map((opt) => (
                <SelectItem key={opt} value={opt} className="mb-0.5 cursor-pointer hover:bg-accent!">
                  {opt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-64">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search invoices"
              aria-label="Search invoices"
              className="h-11 rounded-full pl-10"
            />
            <Search size={14} className="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400" />
          </div>
          <Select
            value={status}
            onValueChange={(v) => {
              if (!v) return;
              setStatus(String(v));
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Invoice status" className="h-11 w-32 cursor-pointer rounded-full data-[size=default]:h-11">
              <SelectValue>{(v: string) => label(v)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {statuses.map((s) => (
                <SelectItem key={s} value={s} className="mb-0.5 cursor-pointer hover:bg-accent!">
                  {label(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:hidden">
        {shown.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No matching invoices.</p>}
        {shown.map((inv) => (
          <article key={inv.id} className="rounded-2xl border border-border bg-background p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="num text-sm font-semibold">{inv.number}</p>
                <p className="wrap-break-word text-sm font-medium">{inv.jobTitle ?? inv.description ?? humanize(inv.type)}</p>
                <p className="text-xs text-muted-foreground">
                  {inv.client ? `${inv.client} · ` : ""}
                  {humanize(inv.type)}
                  {inv.candidateCode ? ` · ${inv.candidateCode}` : ""}
                </p>
              </div>
              <InvoiceStatus status={inv.status} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="font-medium">{formatMoney(inv.amount)}</p>
              <p className="text-sm text-muted-foreground">Due {formatDate(inv.dueDate)}</p>
            </div>
            <Button type="button" variant="outline" className="mt-3 min-h-11 w-full rounded-full" onClick={() => setOpenId(inv.id)}>
              View {inv.number}
            </Button>
          </article>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-md border lg:block">
        <Table className="min-w-[44rem]">
          <TableHeader>
            <TableRow className="hover:bg-transparent!">
              <TableHead>ID</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>For</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Due date</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 && (
              <TableRow className="hover:bg-transparent!">
                <TableCell colSpan={6} className="p-8 text-center text-muted-foreground">
                  No matching invoices.
                </TableCell>
              </TableRow>
            )}
            {shown.map((inv) => (
              <TableRow key={inv.id}>
                <TableCell className="num">{inv.number}</TableCell>
                <TableCell>
                  <InvoiceStatus status={inv.status} />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
                      <Receipt className="size-4 text-muted-foreground" />
                    </span>
                    <div className="max-w-64 min-w-0 max-lg:max-w-40">
                      <p className="wrap-break-word text-sm! font-medium">{inv.jobTitle ?? inv.description ?? humanize(inv.type)}</p>
                      <p className="wrap-break-word text-xs text-muted-foreground">
                        {inv.client ? `${inv.client} · ` : ""}
                        {humanize(inv.type)}
                        {inv.candidateCode ? ` · ${inv.candidateCode}` : ""}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="font-medium">{formatMoney(inv.amount)}</TableCell>
                <TableCell>{formatDate(inv.dueDate)}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon-sm" className="cursor-pointer" aria-label={`View ${inv.number}`} onClick={() => setOpenId(inv.id)}>
                    <Eye />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Showing {shown.length} of {filtered.length} entries
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPage(Math.max(1, current - 1))} className="min-h-11 cursor-pointer rounded-full border px-4 py-1 hover:bg-accent! disabled:cursor-not-allowed disabled:opacity-40" disabled={current === 1}>
            Previous
          </button>
          <div className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-ink px-3 text-white">{current}</div>
          <button type="button" onClick={() => setPage(Math.min(totalPages, current + 1))} className="min-h-11 cursor-pointer rounded-full border px-4 py-1 hover:bg-accent! disabled:cursor-not-allowed disabled:opacity-40" disabled={current === totalPages}>
            Next
          </button>
        </div>
      </div>
      {open && (
        <InvoiceDialog invoice={open} jobHref={jobHref} onClose={() => setOpenId(null)}>
          {actions?.(open)}
        </InvoiceDialog>
      )}
    </Card>
  );
}
