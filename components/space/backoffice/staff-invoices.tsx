"use client";

import { useState } from "react";
import { Pencil, Plus, Send, Trash2 } from "lucide-react";
import { createInvoice, deleteInvoice, setInvoiceDueDate, setInvoiceStatus, updateInvoice } from "@/lib/actions/billing";
import { sendInvoice } from "@/lib/actions/employer";
import { exportInvoicesCsv } from "@/lib/actions/exports";
import { formatMoney } from "@/lib/format";
import { isUnpaid, type Invoice } from "@/lib/invoices";
import { Button } from "@/components/ui/button";
import { CsvButton } from "@/components/space/backoffice/csv-button";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { ActionButton, FormError, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { LinkButton } from "@/components/space/kit/link-button";
import { InvoiceTable } from "@/components/space/table-02/invoice-table";

export type StaffInvoice = Invoice & { clientId: string; placementId: string | null };

export type InvoiceOptions = {
  defaultDue: string;
  clients: { value: string; label: string }[];
  jobs: { value: string; label: string; clientId: string }[];
  placements: { value: string; label: string; clientId: string; jobOrderId: string; code: string | null }[];
};

export function InvoiceHeaderActions({ options }: { options: InvoiceOptions }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <CsvButton load={() => exportInvoicesCsv()} />
      <ActionButton onClick={() => setOpen(true)} disabled={options.clients.length === 0}>
        <Plus /> New invoice
      </ActionButton>
      {open && <InvoiceEditor options={options} onClose={() => setOpen(false)} />}
    </>
  );
}

export function StaffInvoices({ invoices }: { invoices: StaffInvoice[] }) {
  return (
    <InvoiceTable
      invoices={invoices}
      jobHref="/staff/job-orders"
      actions={(i) => (
        <LinkButton href={`/staff/invoices/${i.id}`} className="w-fit">
          Manage invoice
        </LinkButton>
      )}
    />
  );
}

export function InvoiceActions({ invoice, options, isAdmin }: { invoice: StaffInvoice; options: InvoiceOptions; isAdmin: boolean }) {
  const { pending, error, run, call, router } = useAction();
  const [dialog, setDialog] = useState<"edit" | "due" | null>(null);
  const draft = invoice.status === "draft";
  const unpaid = isUnpaid(invoice.status);
  const move = (status: string, success: string) => run(() => setInvoiceStatus(invoice.id, status), { success });

  return (
    <div className="flex flex-col gap-3">
      {draft && <p className="text-sm text-muted-foreground">Sending shows this invoice to {invoice.client} and notifies them.</p>}
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        {draft && (
          <>
            <ActionButton pending={pending} onClick={() => run(() => sendInvoice(invoice.id), { success: "Invoice sent." })}>
              {!pending && <Send />} Send invoice
            </ActionButton>
            <ActionButton variant="outline" disabled={pending} onClick={() => setDialog("edit")}>
              <Pencil /> Edit invoice
            </ActionButton>
          </>
        )}
        {unpaid && (
          <>
            {isAdmin && (
              <ConfirmDialog
                title="Record this invoice as paid?"
                name={invoice.number}
                description="Use this only after the payment arrived outside the app."
                confirmLabel="Record payment"
                trigger={
                  <Button className="cursor-pointer rounded-full px-4" disabled={pending}>
                    Record payment
                  </Button>
                }
                onConfirm={async () => Boolean(await call(() => setInvoiceStatus(invoice.id, "paid"), "Payment recorded."))}
              />
            )}
            <ActionButton variant="outline" disabled={pending} onClick={() => setDialog("due")}>
              Change due date
            </ActionButton>
            {invoice.status === "sent" ? (
              <ActionButton variant="outline" disabled={pending} onClick={() => move("overdue", "Marked overdue.")}>
                Mark overdue
              </ActionButton>
            ) : (
              <ActionButton variant="outline" disabled={pending} onClick={() => move("sent", "Overdue flag cleared.")}>
                Clear overdue
              </ActionButton>
            )}
          </>
        )}
        {(draft || unpaid) && (
          <ConfirmDialog
            title="Cancel this invoice?"
            name={invoice.number}
            description={invoice.type === "timesheet" ? "Its timesheet weeks go back to approved." : "The invoice will no longer be owed."}
            confirmLabel="Cancel invoice"
            cancelLabel="Keep invoice"
            trigger={
              <Button variant="ghost" className="cursor-pointer rounded-full text-destructive" disabled={pending}>
                Cancel invoice
              </Button>
            }
            onConfirm={async () => Boolean(await call(() => setInvoiceStatus(invoice.id, "cancelled"), "Invoice cancelled."))}
          />
        )}
        {isAdmin && (draft || invoice.status === "cancelled") && (
          <ConfirmDialog
            title="Delete this invoice?"
            name={invoice.number}
            trigger={
              <Button variant="ghost" className="cursor-pointer rounded-full text-destructive" disabled={pending}>
                Delete invoice
              </Button>
            }
            onConfirm={async () => {
              const done = await call(() => deleteInvoice(invoice.id), "Invoice deleted.");
              if (done) router.push("/staff/invoices");
              return Boolean(done);
            }}
          />
        )}
        {invoice.status === "paid" && <p className="text-sm text-muted-foreground">This invoice is paid.</p>}
        {invoice.status === "cancelled" && !isAdmin && <p className="text-sm text-muted-foreground">This invoice was cancelled.</p>}
      </div>
      {dialog === "edit" && <InvoiceEditor invoice={invoice} options={options} onClose={() => setDialog(null)} />}
      {dialog === "due" && <DueDialog invoice={invoice} onClose={() => setDialog(null)} />}
    </div>
  );
}

function DueDialog({ invoice, onClose }: { invoice: StaffInvoice; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [due, setDue] = useState(invoice.dueDate ?? "");
  return (
    <FormDialog
      title="Change due date"
      onClose={onClose}
      submitLabel="Save due date"
      pending={pending}
      error={error}
      disabled={!due}
      onSubmit={() => run(() => setInvoiceDueDate(invoice.id, due), { success: "Due date saved.", then: onClose })}
    >
      <TextField label="Due date" type="date" required value={due} onChange={(e) => setDue(e.target.value)} />
    </FormDialog>
  );
}

type Line = { description: string; quantity: string; unitPrice: string; code: string };
const NONE = { value: "", label: "None" };
const blankLine = (): Line => ({ description: "", quantity: "1", unitPrice: "", code: "" });

function InvoiceEditor({ invoice, options, onClose }: { invoice?: StaffInvoice; options: InvoiceOptions; onClose: () => void }) {
  const { pending, error, run, router } = useAction();
  const [clientId, setClientId] = useState(invoice?.clientId ?? options.clients[0]?.value ?? "");
  const [type, setType] = useState(invoice?.type ?? "other");
  const [description, setDescription] = useState(invoice?.description ?? "");
  const [due, setDue] = useState(invoice?.dueDate ?? options.defaultDue);
  const [job, setJob] = useState(invoice?.jobOrderId ?? "");
  const [placement, setPlacement] = useState(invoice?.placementId ?? "");
  const [lines, setLines] = useState<Line[]>(() => {
    if (!invoice) return [blankLine()];
    if (!invoice.lines.length) return [{ description: invoice.description ?? "Invoice total", quantity: "1", unitPrice: String(invoice.amount), code: invoice.candidateCode ?? "" }];
    return invoice.lines.map((l) => ({
      description: l.description,
      quantity: String(l.quantity ?? 1),
      unitPrice: String(l.unitPrice ?? l.amount ?? 0),
      code: l.candidateCode ?? "",
    }));
  });
  const fixedLines = invoice?.type === "timesheet";
  const setLine = (i: number, key: keyof Line, value: string) => setLines((all) => all.map((l, n) => (n === i ? { ...l, [key]: value } : l)));
  const total = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);
  const jobs = options.jobs.filter((j) => j.clientId === clientId);
  const placements = options.placements.filter((p) => p.clientId === clientId);

  const submit = () => {
    const input = {
      description,
      dueDate: due,
      jobOrderId: job || null,
      placementId: placement || null,
      lines: lines.map((l) => ({ description: l.description, quantity: Number(l.quantity), unitPrice: l.unitPrice.trim() === "" ? Number.NaN : Number(l.unitPrice), candidateCode: l.code || null })),
    };
    if (invoice) run(() => updateInvoice(invoice.id, input), { success: "Invoice saved.", then: onClose });
    else
      run(() => createInvoice({ ...input, clientId, invoiceType: type }), {
        success: (r) => `Draft ${r.data.invoiceNumber} created.`,
        then: (r) => router.push(`/staff/invoices/${r.data.invoiceId}`),
      });
  };

  return (
    <FormDialog title={invoice ? `Edit ${invoice.number}` : "New invoice"} description={invoice ? undefined : "Saved as a draft until you send it."} onClose={onClose} onSubmit={submit} submitLabel={invoice ? "Save invoice" : "Create draft"} pending={pending} error={error} disabled={!description.trim() || !due}>
      {!invoice && (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Employer"
            value={clientId}
            options={options.clients}
            onChange={(e) => {
              setClientId(e.target.value);
              setJob("");
              setPlacement("");
            }}
          />
          <SelectField label="Invoice type" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: "other", label: "Other" }, { value: "placement_fee", label: "Placement fee" }]} />
        </div>
      )}
      <TextField label="Description" required maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      <TextField label="Due date" type="date" required value={due} onChange={(e) => setDue(e.target.value)} />
      {fixedLines ? (
        <p className="text-sm text-muted-foreground">Timesheet lines come from the billed weeks and can&apos;t be edited.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Placement"
              value={placement}
              options={[NONE, ...placements]}
              onChange={(e) => {
                setPlacement(e.target.value);
                const p = placements.find((x) => x.value === e.target.value);
                if (p) {
                  setJob(p.jobOrderId);
                  if (p.code && lines.length === 1 && !lines[0].code) setLine(0, "code", p.code);
                }
              }}
            />
            <SelectField label="Job order" value={job} onChange={(e) => setJob(e.target.value)} options={[NONE, ...jobs]} />
          </div>
          {lines.map((l, i) => (
            <fieldset key={i} className="flex flex-col gap-3 rounded-xl border p-3">
              <legend className="px-1 text-xs text-muted-foreground">Line {i + 1}</legend>
              <TextField label="Item" required maxLength={300} value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <TextField label="Quantity" type="number" min={0.01} step="any" required value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} />
                <TextField label="Unit price ($)" type="number" min={0} step="0.01" required value={l.unitPrice} onChange={(e) => setLine(i, "unitPrice", e.target.value)} />
              </div>
              <div className="flex items-end gap-2">
                <TextField className="flex-1" label="Candidate code (optional)" maxLength={40} value={l.code} onChange={(e) => setLine(i, "code", e.target.value)} />
                {lines.length > 1 && (
                  <Button type="button" variant="ghost" size="icon" className="cursor-pointer" aria-label={`Remove line ${i + 1}`} onClick={() => setLines((all) => all.filter((_, n) => n !== i))}>
                    <Trash2 />
                  </Button>
                )}
              </div>
            </fieldset>
          ))}
          <div className="flex items-center justify-between gap-2">
            <ActionButton size="sm" variant="outline" onClick={() => setLines((all) => [...all, blankLine()])}>
              <Plus /> Add line
            </ActionButton>
            <p className="num text-sm font-medium">Total {formatMoney(total)}</p>
          </div>
        </>
      )}
    </FormDialog>
  );
}
