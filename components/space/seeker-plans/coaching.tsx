"use client";

import { useState } from "react";
import { cancelCoachingSession, requestCoachingSession } from "@/lib/actions/plans";
import { formatCents, formatDate, formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { ActionButton, AreaField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { LinkButton } from "@/components/space/kit/link-button";
import { Panel, StatusBadge } from "@/components/space/kit/page";

export type CoachingPackage = { id: string; title: string; description: string | null; priceCents: number; sessions: number };
export type CoachingSession = { id: string; packageId: string | null; title: string; status: string; scheduledAt: string | null; createdAt: string; note: string | null };

export function Coaching({ packages, sessions }: { packages: CoachingPackage[]; sessions: CoachingSession[] }) {
  const { call } = useAction();
  const [booking, setBooking] = useState<CoachingPackage | null>(null);
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">1:1 coaching</h2>
      {packages.length === 0 && (
        <Panel>
          <p className="text-sm text-muted-foreground">No coaching packages are open right now. Ask Bria what&apos;s coming next.</p>
          <LinkButton href="/app/chat" variant="outline" className="w-fit">
            Chat with Bria
          </LinkButton>
        </Panel>
      )}
      {packages.map((p) => {
        const open = sessions.some((s) => s.packageId === p.id && (s.status === "requested" || s.status === "scheduled"));
        return (
          <div key={p.id} className="flex flex-col gap-4 rounded-3xl border bg-linear-to-r from-mint/5 to-brand/5 p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="num text-[11px] tracking-widest text-muted-foreground uppercase">Coaching package</p>
              <p className="num text-xs text-muted-foreground uppercase">
                {p.sessions} {p.sessions === 1 ? "session" : "sessions"} · {formatCents(p.priceCents)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border bg-background font-semibold">{p.title.charAt(0)}</span>
              <div className="min-w-48 flex-1">
                <h3 className="font-semibold">{p.title}</h3>
                {p.description && <p className="text-sm text-muted-foreground">{p.description}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <ActionButton className="bg-mint text-white hover:bg-mint/90" disabled={open} onClick={() => setBooking(p)}>
                  {open ? "Requested" : "Request a session"}
                </ActionButton>
                <LinkButton href="/app/chat" variant="outline">
                  Ask Bria
                </LinkButton>
              </div>
            </div>
          </div>
        );
      })}
      {sessions.length > 0 && (
        <Panel title="Your coaching">
          <ul className="flex flex-col divide-y">
            {sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{s.title}</p>
                  <p className="text-xs text-muted-foreground">{s.scheduledAt ? formatDateTime(s.scheduledAt) : `Requested ${formatDate(s.createdAt)}`}</p>
                  {s.note && <p className="mt-1 text-sm text-muted-foreground">{s.note}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={s.status} />
                  {(s.status === "requested" || s.status === "scheduled") && (
                    <ConfirmDialog
                      title="Cancel this session?"
                      name={s.title}
                      confirmLabel="Cancel session"
                      cancelLabel="Keep it"
                      trigger={
                        <Button variant="ghost" size="sm" className="cursor-pointer rounded-full text-destructive">
                          Cancel
                        </Button>
                      }
                      onConfirm={async () => Boolean(await call(() => cancelCoachingSession(s.id), "Session cancelled."))}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {booking && <RequestDialog pkg={booking} onClose={() => setBooking(null)} />}
    </section>
  );
}

function RequestDialog({ pkg, onClose }: { pkg: CoachingPackage; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [note, setNote] = useState("");
  return (
    <FormDialog
      title={`Request ${pkg.title}`}
      description="A coach will follow up with a time. Nothing is charged now."
      onClose={onClose}
      submitLabel="Send request"
      pending={pending}
      error={error}
      onSubmit={() => run(() => requestCoachingSession({ packageId: pkg.id, note }), { success: "Coaching request sent.", then: onClose })}
    >
      <AreaField label="What do you want help with?" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
