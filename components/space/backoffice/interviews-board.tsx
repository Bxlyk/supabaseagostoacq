"use client";

import { useState } from "react";
import { CalendarPlus, ExternalLink, MapPin, Phone, Video } from "lucide-react";
import { setInterviewOutcome } from "@/lib/actions/applications";
import { saveInterviewNotes } from "@/lib/actions/backoffice";
import { formatDateTime, humanize, safeHttpUrl } from "@/lib/format";
import { interviewColor } from "@/lib/interviews";
import { InterviewDialog, type InterviewDraft } from "@/components/space/backoffice/interview-dialog";
import { EventCalendar } from "@/components/space/calendar-08/event-calendar";
import { DataTable, TitleCell } from "@/components/space/datatable-10/data-table";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { ActionButton, AreaField, FormError, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { LinkButton } from "@/components/space/kit/link-button";
import { Detail, StatusBadge } from "@/components/space/kit/page";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";

export type StaffInterview = InterviewDraft & {
  applicationId: string;
  name: string;
  code: string;
  title: string;
  company: string;
  closed: boolean;
  status: string;
  notes: string | null;
};

type View = "upcoming" | "needs" | "past" | "all";
const ICONS = { phone: Phone, onsite: MapPin, video: Video } as Record<string, typeof Video>;

export function InterviewsBoard({
  interviews,
  applications,
  initialDay,
  now,
}: {
  interviews: StaffInterview[];
  applications: { id: string; label: string }[];
  initialDay: string;
  now: string;
}) {
  const [view, setView] = useState<View>("upcoming");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ day?: string } | null>(null);
  const [moving, setMoving] = useState<StaffInterview | null>(null);
  const isFuture = (i: StaffInterview) => new Date(i.scheduledAt) >= new Date(now);
  const bucket = (i: StaffInterview): View => (i.status !== "scheduled" ? "past" : isFuture(i) ? "upcoming" : "needs");
  const q = query.trim().toLowerCase();
  const rows = interviews.filter((i) => (view === "all" || bucket(i) === view) && (!q || `${i.name} ${i.code} ${i.title} ${i.company}`.toLowerCase().includes(q)));
  if (view === "upcoming") rows.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const count = (v: View) => interviews.filter((i) => bucket(i) === v).length;
  const open = interviews.find((i) => i.id === openId);

  return (
    <div className="flex flex-col gap-6">
      {interviews.length === 0 ? (
        <EmptyState title="No interviews yet" description="Schedule one for a candidate in review, interview or offer." action={{ label: "Schedule interview", onClick: () => setAdding({}) }} />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[22rem_minmax(0,1fr)] xl:items-start">
          <EventCalendar
            initialDay={initialDay}
            onAdd={(day) => setAdding({ day })}
            onSelectEvent={setOpenId}
            events={interviews
              .filter((i) => i.status !== "cancelled")
              .map((i) => ({ id: i.id, title: `${i.name} · ${i.title}`, start: i.scheduledAt, minutes: i.durationMinutes, color: interviewColor(i.format) }))}
          />
          <DataTable
            id="staff-interviews"
            title="Interviews"
            description="Open an interview to reschedule it or record the outcome."
            rows={rows}
            empty="No interviews in this view."
            pageSize={12}
            action={
              <ActionButton onClick={() => setAdding({})}>
                <CalendarPlus /> Schedule interview
              </ActionButton>
            }
            toolbar={
              <>
                <SearchInput value={query} onChange={setQuery} label="Search interviews" />
                <PillTabs
                  label="View"
                  value={view}
                  onChange={setView}
                  items={[
                    { value: "upcoming", label: "Upcoming", count: count("upcoming") },
                    { value: "needs", label: "Needs outcome", count: count("needs") },
                    { value: "past", label: "Done", count: count("past") },
                    { value: "all", label: "All" },
                  ]}
                />
              </>
            }
            columns={[
              {
                id: "candidate",
                header: "Candidate",
                cell: (i) => (
                  <button type="button" className="cursor-pointer" onClick={() => setOpenId(i.id)}>
                    <TitleCell icon={ICONS[i.format] ?? Video} title={i.name} subtitle={i.code} />
                  </button>
                ),
              },
              {
                id: "role",
                header: "Role",
                cell: (i) => (
                  <div>
                    <p className="text-sm font-medium">{i.title}</p>
                    <p className="text-xs text-muted-foreground">{i.company}</p>
                  </div>
                ),
              },
              { id: "when", header: "When", cell: (i) => <span className="whitespace-nowrap">{formatDateTime(i.scheduledAt)}</span> },
              { id: "status", header: "Status", cell: (i) => <StatusBadge status={i.status} /> },
              {
                id: "action",
                header: "Action",
                cell: (i) => (
                  <ActionButton size="sm" variant="outline" aria-label={`Manage interview for ${i.name}`} onClick={() => setOpenId(i.id)}>
                    Manage
                  </ActionButton>
                ),
              },
            ]}
          />
        </div>
      )}
      {open && (
        <InterviewDetail
          key={open.id}
          interview={open}
          onClose={() => setOpenId(null)}
          onReschedule={() => {
            setOpenId(null);
            setMoving(open);
          }}
        />
      )}
      {adding && <InterviewDialog applications={applications} day={adding.day} onClose={() => setAdding(null)} />}
      {moving && <InterviewDialog interview={moving} onClose={() => setMoving(null)} />}
    </div>
  );
}

function InterviewDetail({ interview: i, onClose, onReschedule }: { interview: StaffInterview; onClose: () => void; onReschedule: () => void }) {
  const { pending, error, run } = useAction();
  const url = safeHttpUrl(i.link);
  const [notes, setNotes] = useState(i.notes ?? "");
  const outcome = (value: string, label: string) => run(() => setInterviewOutcome(i.id, value), { success: `Interview marked ${label}.`, then: onClose });
  return (
    <FormDialog title={i.name} description={`${i.code} · ${i.title} at ${i.company}`} onClose={onClose} pending={pending}>
      <dl className="grid grid-cols-2 gap-4">
        <Detail label="When">{formatDateTime(i.scheduledAt)}</Detail>
        <Detail label="Length">{i.durationMinutes} minutes</Detail>
        <Detail label="Format">{humanize(i.format)}</Detail>
        <Detail label="Status">
          <StatusBadge status={i.status} />
        </Detail>
        <div className="col-span-2">
          <Detail label="Link or location">
            {url ? (
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all text-brand">
                {url} <ExternalLink className="size-3.5 shrink-0" />
              </a>
            ) : (
              (i.link ?? "—")
            )}
          </Detail>
        </div>
      </dl>
      <AreaField label="Notes for the candidate" rows={2} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      {notes.trim() !== (i.notes ?? "") && (
        <ActionButton size="sm" variant="outline" className="w-fit" disabled={pending} onClick={() => run(() => saveInterviewNotes(i.id, notes), { success: "Interview notes saved." })}>
          Save interview notes
        </ActionButton>
      )}
      <FormError message={error} />
      {i.status === "scheduled" && (
        <div className="flex flex-wrap gap-2">
          <ActionButton disabled={pending} onClick={() => outcome("completed", "completed")}>
            Completed
          </ActionButton>
          <ActionButton variant="outline" disabled={pending} onClick={() => outcome("no_show", "no-show")}>
            No-show
          </ActionButton>
          <ActionButton variant="ghost" className="text-destructive" disabled={pending} onClick={() => outcome("cancelled", "cancelled")}>
            Cancel interview
          </ActionButton>
        </div>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-4">
        {!i.closed && (
          <ActionButton variant="outline" disabled={pending} onClick={onReschedule}>
            Reschedule
          </ActionButton>
        )}
        <LinkButton href={`/staff/pipeline/${i.applicationId}`} variant="ghost">
          View application
        </LinkButton>
      </div>
    </FormDialog>
  );
}
