"use client";

import { useState } from "react";
import { Check, Clock, X } from "lucide-react";
import { reviewTimesheet } from "@/lib/actions/employer";
import type { EmployerTimesheet } from "@/lib/employer/data";
import { formatDate, humanize } from "@/lib/format";
import { DataTable, ProgressCell, TitleCell } from "@/components/space/datatable-10/data-table";
import { ActionButton, AreaField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { Panel, StatusBadge } from "@/components/space/kit/page";
import { PillTabs } from "@/components/space/kit/toolbar";

type Row = EmployerTimesheet & { id: string };

export function TimesheetList({ timesheets }: { timesheets: EmployerTimesheet[] }) {
  const { pending, run } = useAction();
  const [rejecting, setRejecting] = useState<EmployerTimesheet | null>(null);
  const [filter, setFilter] = useState("all");
  const waiting = timesheets.filter((t) => t.status === "submitted");
  const rows: Row[] = timesheets.filter((t) => filter === "all" || t.status === filter).map((t) => ({ ...t, id: t.timesheet_id }));
  const statuses = [...new Set(timesheets.map((t) => t.status))];

  return (
    <div className="flex flex-col gap-3 lg:gap-6">
      <Panel title="Waiting for your approval" className="max-lg:gap-2 max-lg:p-3">
        {waiting.length === 0 && <p className="text-sm text-muted-foreground">No timesheets need approval.</p>}
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {waiting.map((t) => (
            <li key={t.timesheet_id} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border p-3 lg:gap-3 lg:p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="num text-sm font-semibold">{t.candidate_code}</p>
                  <p className="text-sm wrap-break-word text-muted-foreground">
                    {t.job_title} · week of {formatDate(t.week_start)}
                  </p>
                </div>
                <span className="num shrink-0 text-lg font-semibold">{t.hours}h</span>
              </div>
              {t.notes && <p className="text-sm text-muted-foreground">{t.notes}</p>}
              <div className="grid grid-cols-2 gap-2">
                <ActionButton variant="outline" disabled={pending} onClick={() => setRejecting(t)}>
                  <X /> Reject
                </ActionButton>
                <ActionButton disabled={pending} onClick={() => run(() => reviewTimesheet(t.timesheet_id, "approve"), { success: "Timesheet approved." })}>
                  <Check /> Approve
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      <DataTable
        id="employer-timesheets"
        title="All timesheets"
        description="Drag column headers to reorder."
        rows={rows}
        toolbar={<PillTabs label="Timesheet status" value={filter} onChange={setFilter} items={["all", ...statuses].map((s) => ({ value: s, label: humanize(s) }))} />}
        columns={[
          { id: "candidate", header: "Candidate", cell: (t) => <TitleCell icon={Clock} title={t.candidate_code} subtitle={t.job_title} /> },
          { id: "week", header: "Week of", cell: (t) => formatDate(t.week_start) },
          { id: "hours", header: "Hours", cell: (t) => <ProgressCell value={(t.hours / 40) * 100} label={`${t.hours} hours`} /> },
          { id: "status", header: "Status", cell: (t) => <StatusBadge status={t.status} /> },
          { id: "note", header: "Your note", cell: (t) => <span className="block max-w-56 truncate text-muted-foreground">{t.client_note ?? "—"}</span> },
        ]}
      />
      {rejecting && <RejectDialog timesheet={rejecting} onClose={() => setRejecting(null)} />}
    </div>
  );
}

function RejectDialog({ timesheet, onClose }: { timesheet: EmployerTimesheet; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [note, setNote] = useState("");
  return (
    <FormDialog
      title="Reject timesheet"
      description={`${timesheet.candidate_code} · week of ${formatDate(timesheet.week_start)}`}
      onClose={onClose}
      submitLabel="Reject"
      pending={pending}
      error={error}
      disabled={!note.trim()}
      onSubmit={() => run(() => reviewTimesheet(timesheet.timesheet_id, "reject", note), { success: "Timesheet sent back.", then: onClose })}
    >
      <AreaField label="What needs fixing?" required maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
