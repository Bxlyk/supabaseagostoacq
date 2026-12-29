"use client";

import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { scheduleCoachingSession } from "@/lib/actions/plans";
import { fromZonedInput, toZonedInput } from "@/lib/backoffice/time";
import { formatDate, formatDateTime } from "@/lib/format";
import { AssigneePicker, type Teammate } from "@/components/space/combobox-11/assignee-picker";
import { DataTable, TitleCell } from "@/components/space/datatable-10/data-table";
import { ActionButton, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { StatusBadge } from "@/components/space/kit/page";

export type StaffCoaching = { id: string; name: string; code: string; title: string; status: string; coachId: string | null; coach: string | null; scheduledAt: string | null; createdAt: string; note: string | null };

export function CoachingTable({ sessions, staff, me }: { sessions: StaffCoaching[]; staff: Teammate[]; me: string }) {
  const [open, setOpen] = useState<StaffCoaching | null>(null);
  return (
    <>
      <DataTable
        id="staff-coaching"
        title="Coaching requests"
        description="Assign a coach and a time."
        rows={sessions}
        columns={[
          { id: "seeker", header: "Seeker", cell: (s) => <TitleCell icon={GraduationCap} title={s.name} subtitle={s.code} /> },
          { id: "package", header: "Package", cell: (s) => s.title },
          { id: "note", header: "Note", cell: (s) => <span className="block max-w-56 truncate text-muted-foreground">{s.note ?? "—"}</span> },
          { id: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
          { id: "when", header: "When", cell: (s) => (s.scheduledAt ? `${formatDateTime(s.scheduledAt)}${s.coach ? ` · ${s.coach}` : ""}` : `Requested ${formatDate(s.createdAt)}`) },
          {
            id: "action",
            header: "Action",
            cell: (s) =>
              s.status === "requested" || s.status === "scheduled" ? (
                <ActionButton size="sm" variant="outline" aria-label={`Schedule coaching for ${s.name}`} onClick={() => setOpen(s)}>
                  {s.status === "scheduled" ? "Reschedule" : "Schedule"}
                </ActionButton>
              ) : null,
          },
        ]}
      />
      {open && <ScheduleDialog session={open} staff={staff} me={me} onClose={() => setOpen(null)} />}
    </>
  );
}

function ScheduleDialog({ session, staff, me, onClose }: { session: StaffCoaching; staff: Teammate[]; me: string; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [coach, setCoach] = useState<string | null>(session.coachId ?? me);
  const [when, setWhen] = useState(session.scheduledAt ? toZonedInput(session.scheduledAt) : "");
  const iso = fromZonedInput(when);
  return (
    <FormDialog
      title={`Schedule ${session.name}`}
      description={session.note ?? session.title}
      onClose={onClose}
      submitLabel="Save"
      pending={pending}
      error={error}
      disabled={!coach || !iso}
      onSubmit={() => coach && iso && run(() => scheduleCoachingSession({ sessionId: session.id, coachId: coach, scheduledAt: iso }), { success: "Coaching scheduled.", then: onClose })}
    >
      <AssigneePicker label="Coach" className="max-w-none" people={staff} value={coach} onChange={setCoach} />
      <TextField label="Date and time (CT)" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
    </FormDialog>
  );
}
