"use client";

import { useState } from "react";
import { GraduationCap, Package, Plus } from "lucide-react";
import { scheduleCoachingSession } from "@/lib/actions/plans";
import { deleteCoachingPackage, saveCoachingPackage, setCoachingOutcome } from "@/lib/actions/programs";
import { fromZonedInput, toZonedInput } from "@/lib/backoffice/time";
import { formatCents, formatDate, formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { AssigneePicker, type Teammate } from "@/components/space/combobox-11/assignee-picker";
import { DataTable, TitleCell } from "@/components/space/datatable-10/data-table";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { ActionButton, AreaField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { StatusBadge } from "@/components/space/kit/page";
import { ToggleRow } from "@/components/space/user-profile-02/shared";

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
          { id: "note", header: "Note", cell: (s) => <span className="block max-w-56 wrap-break-word text-muted-foreground max-lg:max-w-36">{s.note ?? "—"}</span> },
          { id: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
          { id: "when", header: "When", cell: (s) => (s.scheduledAt ? `${formatDateTime(s.scheduledAt)}${s.coach ? ` · ${s.coach}` : ""}` : `Requested ${formatDate(s.createdAt)}`) },
          {
            id: "action",
            header: "Action",
            cell: (s) =>
              s.status === "requested" || s.status === "scheduled" ? (
                <div className="flex gap-1">
                  <ActionButton size="sm" variant="outline" aria-label={`Schedule coaching for ${s.name}`} onClick={() => setOpen(s)}>
                    {s.status === "scheduled" ? "Reschedule" : "Schedule"}
                  </ActionButton>
                  <OutcomeButtons session={s} />
                </div>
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

function OutcomeButtons({ session }: { session: StaffCoaching }) {
  const { pending, run, call } = useAction();
  return (
    <>
      {session.status === "scheduled" && (
        <ActionButton size="sm" variant="ghost" disabled={pending} aria-label={`Complete coaching for ${session.name}`} onClick={() => run(() => setCoachingOutcome(session.id, "completed"), { success: "Session completed." })}>
          Complete
        </ActionButton>
      )}
      <ConfirmDialog
        title="Cancel this session?"
        name={session.name}
        description="The session will be closed."
        confirmLabel="Cancel session"
        cancelLabel="Keep session"
        trigger={
          <Button variant="ghost" size="sm" className="cursor-pointer rounded-full text-destructive" disabled={pending} aria-label={`Cancel coaching for ${session.name}`}>
            Cancel
          </Button>
        }
        onConfirm={async () => Boolean(await call(() => setCoachingOutcome(session.id, "cancelled"), "Session cancelled."))}
      />
    </>
  );
}

type CoachingPackage = { id: string; slug: string; title: string; description: string | null; priceCents: number; sessionCount: number; published: boolean };

export function CoachingPackages({ packages, isAdmin }: { packages: CoachingPackage[]; isAdmin: boolean }) {
  const { call } = useAction();
  const [editing, setEditing] = useState<CoachingPackage | "new" | null>(null);
  return (
    <>
      <DataTable
        id="coaching-packages"
        title="Packages"
        description="Prices are shown on the plans page. Payments are not live yet."
        rows={packages}
        empty="No coaching packages yet."
        action={
          <ActionButton variant="outline" onClick={() => setEditing("new")}>
            <Plus /> New package
          </ActionButton>
        }
        columns={[
          { id: "title", header: "Package", cell: (p) => <TitleCell icon={Package} title={p.title} subtitle={p.slug} /> },
          { id: "sessions", header: "Sessions", cell: (p) => <span className="num">{p.sessionCount}</span> },
          { id: "price", header: "Price", cell: (p) => <span className="num">{formatCents(p.priceCents)}</span> },
          { id: "status", header: "Status", cell: (p) => <StatusBadge status={p.published ? "published" : "draft"} /> },
          {
            id: "action",
            header: "Action",
            cell: (p) => (
              <div className="flex gap-1">
                <ActionButton size="sm" variant="outline" aria-label={`Edit ${p.title}`} onClick={() => setEditing(p)}>
                  Edit
                </ActionButton>
                {isAdmin && (
                  <ConfirmDialog
                    title="Delete this package?"
                    name={p.title}
                    trigger={
                      <Button variant="ghost" size="sm" className="cursor-pointer rounded-full text-destructive" aria-label={`Delete ${p.title}`}>
                        Delete
                      </Button>
                    }
                    onConfirm={async () => Boolean(await call(() => deleteCoachingPackage(p.id), "Package deleted."))}
                  />
                )}
              </div>
            ),
          },
        ]}
      />
      {editing && <PackageDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

function PackageDialog({ item, onClose }: { item: CoachingPackage | null; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [price, setPrice] = useState(item ? String(item.priceCents / 100) : "");
  const [count, setCount] = useState(String(item?.sessionCount ?? 1));
  const [published, setPublished] = useState(item?.published ?? false);
  const link = slug || slugify(title);
  return (
    <FormDialog
      title={item ? "Edit package" : "New package"}
      onClose={onClose}
      submitLabel="Save package"
      pending={pending}
      error={error}
      disabled={!title.trim() || !link || price.trim() === ""}
      onSubmit={() =>
        run(() => saveCoachingPackage({ slug: link, title, description, priceCents: Math.round(Number(price) * 100), sessionCount: Number(count), isPublished: published }, item?.id), {
          success: "Package saved.",
          then: onClose,
        })
      }
    >
      <TextField label="Title" maxLength={120} required value={title} onChange={(e) => setTitle(e.target.value)} />
      <TextField label="Link name" maxLength={100} value={slug} placeholder={slugify(title)} onChange={(e) => setSlug(e.target.value)} />
      <AreaField label="Description" rows={3} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Price ($)" type="number" min={0} step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} />
        <TextField label="Sessions" type="number" min={1} max={50} required value={count} onChange={(e) => setCount(e.target.value)} />
      </div>
      <ToggleRow title="Published" description="Show it on the plans page." checked={published} onCheckedChange={setPublished} />
    </FormDialog>
  );
}
