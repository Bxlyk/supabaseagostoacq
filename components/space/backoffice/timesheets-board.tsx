"use client";

import { useState } from "react";
import { Clock, Plus, Receipt } from "lucide-react";
import { reopenTimesheet, setTimesheetDecision } from "@/lib/actions/billing";
import { billTimesheets, saveTimesheet } from "@/lib/actions/employer";
import { exportTimesheetsCsv } from "@/lib/actions/exports";
import { formatDate, formatMoney, humanize } from "@/lib/format";
import { CsvButton } from "@/components/space/backoffice/csv-button";
import { PlacementRatesButton } from "@/components/space/backoffice/placement-controls";
import { DataTable, TitleCell } from "@/components/space/datatable-10/data-table";
import { ActionButton, AreaField, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { Panel, StatusBadge } from "@/components/space/kit/page";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";

type Placement = { id: string; name: string; code: string; clientId: string; company: string; title: string; billRate: number | null; payRate: number | null; payPeriod: string | null; active: boolean };
type Billable = { clientId: string; company: string; weeks: number; hours: number; amount: number; missingRate: boolean };
type Sheet = { id: string; placementId: string; weekStart: string; hours: number; notes: string | null; clientNote: string | null; status: string; billed: boolean };

const EDITABLE = ["draft", "submitted", "rejected"];

function mondayOf(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(`${value}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function TimesheetsBoard({ placements, sheets, billable, thisWeek, isAdmin }: { placements: Placement[]; sheets: Sheet[]; billable: Billable[]; thisWeek: string; isAdmin: boolean }) {
  const { pending, run } = useAction();
  const [deciding, setDeciding] = useState<Sheet | null>(null);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Sheet | "new" | null>(null);
  const [billing, setBilling] = useState<{ clientId: string; company: string } | null>(null);
  const byId = new Map(placements.map((p) => [p.id, p]));
  const q = query.trim().toLowerCase();
  const rows = sheets.flatMap((s) => {
    const p = byId.get(s.placementId);
    if (!p || (status !== "all" && s.status !== status)) return [];
    if (q && !`${p.name} ${p.code} ${p.company} ${p.title}`.toLowerCase().includes(q)) return [];
    return [{ ...s, p }];
  });

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      {billable.length > 0 && (
        <Panel title="Ready to bill" eyebrow="Approved weeks" className="max-lg:gap-3 max-lg:p-4">
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {billable.map((b) => (
              <li key={b.clientId} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
                <div>
                  <p className="font-medium">{b.company}</p>
                  <p className="text-sm text-muted-foreground">
                    {b.weeks} {b.weeks === 1 ? "week" : "weeks"} · {b.hours} h · {formatMoney(b.amount)}
                  </p>
                  {b.missingRate && (
                    <div className="mt-2 flex flex-col gap-2">
                      <p className="text-sm text-destructive">{isAdmin ? "Set the missing bill rate before billing." : "An admin needs to set a missing bill rate."}</p>
                      {isAdmin &&
                        placements
                          .filter((p) => p.clientId === b.clientId && p.billRate == null)
                          .map((p) => <PlacementRatesButton key={p.id} size="sm" label={`Set rate for ${p.name}`} placement={{ ...p, hourly: true }} />)}
                    </div>
                  )}
                </div>
                <ActionButton disabled={b.missingRate} onClick={() => setBilling(b)}>
                  <Receipt /> Create invoice
                </ActionButton>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <DataTable
        id="staff-timesheets"
        title="Weekly hours"
        description="Employers approve submitted weeks."
        rows={rows}
        empty="No timesheets in this view."
        action={
          <div className="flex flex-wrap gap-2">
            <CsvButton load={() => exportTimesheetsCsv({ status: status === "all" ? null : status })} />
            <ActionButton onClick={() => setEditing("new")}>
              <Plus /> Log hours
            </ActionButton>
          </div>
        }
        toolbar={
          <>
            <SearchInput value={query} onChange={setQuery} label="Search timesheets" />
            <PillTabs label="Status" value={status} onChange={setStatus} items={["all", "draft", "submitted", "approved", "rejected", "billed"].map((v) => ({ value: v, label: humanize(v) }))} />
          </>
        }
        columns={[
          { id: "person", header: "Placement", cell: (r) => <TitleCell icon={Clock} title={r.p.name} subtitle={`${r.p.code} · ${r.p.title}`} /> },
          { id: "client", header: "Client", cell: (r) => r.p.company },
          { id: "week", header: "Week of", cell: (r) => <span className="whitespace-nowrap">{formatDate(r.weekStart)}</span> },
          { id: "hours", header: "Hours", cell: (r) => <span className="num">{r.hours}</span> },
          { id: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
          { id: "note", header: "Employer note", cell: (r) => <span className="block max-w-48 wrap-break-word text-muted-foreground">{r.clientNote ?? "—"}</span> },
          {
            id: "action",
            header: "Action",
            cell: (r) =>
              EDITABLE.includes(r.status) ? (
                <div className="flex gap-1">
                  <ActionButton size="sm" variant="outline" aria-label={`Edit timesheet for ${r.p.name}`} onClick={() => setEditing(r)}>
                    Edit
                  </ActionButton>
                  {r.status === "submitted" && (
                    <ActionButton size="sm" variant="ghost" aria-label={`Review timesheet for ${r.p.name}`} onClick={() => setDeciding(r)}>
                      Review
                    </ActionButton>
                  )}
                </div>
              ) : r.status === "approved" && !r.billed ? (
                <ActionButton size="sm" variant="ghost" disabled={pending} aria-label={`Reopen timesheet for ${r.p.name}`} onClick={() => run(() => reopenTimesheet(r.id), { success: "Timesheet reopened." })}>
                  Reopen
                </ActionButton>
              ) : (
                <span className="text-xs text-muted-foreground">Locked</span>
              ),
          },
        ]}
      />
      {editing && <SheetDialog placements={placements} sheets={sheets} sheet={editing === "new" ? null : editing} thisWeek={thisWeek} onClose={() => setEditing(null)} />}
      {deciding && <DecisionDialog sheet={deciding} name={byId.get(deciding.placementId)?.name ?? ""} onClose={() => setDeciding(null)} />}
      {billing && <BillDialog {...billing} onClose={() => setBilling(null)} />}
    </div>
  );
}

function SheetDialog({ placements, sheets, sheet, thisWeek, onClose }: { placements: Placement[]; sheets: Sheet[]; sheet: Sheet | null; thisWeek: string; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const choices = sheet ? placements.filter((p) => p.id === sheet.placementId) : placements.filter((p) => p.active);
  const [placementId, setPlacementId] = useState(sheet?.placementId ?? choices[0]?.id ?? "");
  const [week, setWeek] = useState(sheet?.weekStart ?? thisWeek);
  const [hours, setHours] = useState(sheet ? String(sheet.hours) : "40");
  const [notes, setNotes] = useState(sheet?.notes ?? "");
  const existing = sheets.find((s) => s.placementId === placementId && s.weekStart === week);
  const locked = existing && !EDITABLE.includes(existing.status);
  const h = Number(hours);
  const valid = Boolean(placementId && week) && hours.trim() !== "" && h >= 0 && h <= 168 && !locked;
  const save = (submit: boolean) =>
    run(() => saveTimesheet({ placementId, weekStart: week, hours: h, notes, submit }), { success: submit ? "Timesheet submitted." : "Draft saved.", then: onClose });

  return (
    <FormDialog
      title={sheet ? "Edit timesheet" : "Log hours"}
      description="Submitted weeks go to the employer for approval."
      onClose={onClose}
      submitLabel="Submit for approval"
      pending={pending}
      error={error}
      disabled={!valid}
      onSubmit={() => save(true)}
    >
      {choices.length === 0 ? (
        <p className="text-sm text-muted-foreground">No active hourly placements.</p>
      ) : (
        <SelectField label="Placement" disabled={Boolean(sheet)} value={placementId} onChange={(e) => setPlacementId(e.target.value)} options={choices.map((p) => ({ value: p.id, label: `${p.name} (${p.code}) · ${p.company}` }))} />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Week of" type="date" disabled={Boolean(sheet)} value={week} onChange={(e) => setWeek(mondayOf(e.target.value))} hint="Weeks start on Monday." />
        <TextField label="Hours" type="number" min={0} max={168} step={0.25} value={hours} onChange={(e) => setHours(e.target.value)} />
      </div>
      {!sheet && existing && (
        <p className="rounded-lg bg-chart-3/10 p-3 text-sm">
          {locked ? `This week is already ${existing.status}.` : `This week already has ${existing.hours} hours (${existing.status}). Saving replaces it.`}
        </p>
      )}
      {sheet?.clientNote && <p className="rounded-lg bg-muted p-3 text-sm">Employer: {sheet.clientNote}</p>}
      <AreaField label="Notes" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <ActionButton variant="ghost" className="w-fit" disabled={!valid || pending} onClick={() => save(false)}>
        Save as draft
      </ActionButton>
    </FormDialog>
  );
}

function DecisionDialog({ sheet, name, onClose }: { sheet: Sheet; name: string; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [note, setNote] = useState("");
  return (
    <FormDialog
      title={`Review hours for ${name}`}
      description={`${sheet.hours} hours for the week of ${formatDate(sheet.weekStart)}. Use this when the employer decided outside the app.`}
      onClose={onClose}
      submitLabel="Approve"
      pending={pending}
      error={error}
      onSubmit={() => run(() => setTimesheetDecision(sheet.id, "approve", note), { success: "Timesheet approved.", then: onClose })}
    >
      <AreaField label="Note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} hint="Required to reject." />
      <ActionButton variant="outline" className="w-fit text-destructive" disabled={pending || !note.trim()} onClick={() => run(() => setTimesheetDecision(sheet.id, "reject", note), { success: "Timesheet rejected.", then: onClose })}>
        Reject
      </ActionButton>
    </FormDialog>
  );
}

function BillDialog({ clientId, company, onClose }: { clientId: string; company: string; onClose: () => void }) {
  const { pending, error, run, router } = useAction();
  const [through, setThrough] = useState("");
  const [due, setDue] = useState("14");
  const d = Number(due);
  return (
    <FormDialog
      title={`Bill ${company}`}
      description="Creates one draft invoice from approved weeks. You can review it before sending."
      onClose={onClose}
      submitLabel="Create draft invoice"
      pending={pending}
      error={error}
      disabled={due.trim() === "" || !Number.isInteger(d) || d < 0 || d > 120}
      onSubmit={() => run(() => billTimesheets({ clientId, through: through || null, dueDays: d }), { success: "Draft invoice created.", then: (r) => router.push(`/staff/invoices/${r.data.invoiceId}`) })}
    >
      <TextField label="Through week of (optional)" type="date" value={through} onChange={(e) => setThrough(e.target.value)} hint="Leave empty to bill every approved week." />
      <TextField label="Days until due" type="number" min={0} max={120} value={due} onChange={(e) => setDue(e.target.value)} />
    </FormDialog>
  );
}
