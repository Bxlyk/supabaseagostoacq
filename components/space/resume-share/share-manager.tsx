"use client";

import { useState, useSyncExternalStore } from "react";
import { CalendarClock, Check, ExternalLink, Link2, RotateCcw } from "lucide-react";
import { createResumeShare, deleteShareComment, resolveShareComment, revokeResumeShare, setResumeShareComments } from "@/lib/actions/seeker-tools";
import { deleteResumeShare, setResumeShareExpiry } from "@/lib/actions/seeker-workspace";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { ActionButton, CopyButton, SelectField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { Panel, StatusBadge } from "@/components/space/kit/page";
import { ToggleRow } from "@/components/space/user-profile-02/shared";

export type ShareLink = {
  id: string;
  token: string;
  resumeTitle: string;
  allowComments: boolean;
  expiresAt: string | null;
  createdAt: string;
  views: number;
  state: "active" | "expired" | "revoked";
  comments: { id: string; author: string; body: string; resolved: boolean; at: string }[];
};

const noop = () => () => {};

export function ShareManager({ shares, resumes, commentsVisible = false }: { shares: ShareLink[]; resumes: { id: string; title: string; hasFile: boolean }[]; commentsVisible?: boolean }) {
  const { pending, run, call } = useAction();
  const [creating, setCreating] = useState(false);
  const [extending, setExtending] = useState<ShareLink | null>(null);
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const visible = shares.filter((s) => s.state !== "revoked" || s.comments.length > 0);
  return (
    <Panel
      title="Share links"
      eyebrow="Get feedback"
      action={
        resumes.length > 0 && (
          <ActionButton variant="outline" onClick={() => setCreating(true)}>
            <Link2 /> New share link
          </ActionButton>
        )
      }
    >
      {visible.length === 0 && <p className="text-sm text-muted-foreground">{resumes.length ? "Create a private link so a friend or mentor can read your resume and leave comments." : "Add a resume first to share it."}</p>}
      <ul className="flex flex-col gap-4">
        {visible.map((s) => {
          const path = `/r/${s.token}`;
          const active = s.state === "active";
          return (
            <li key={s.id} className="flex flex-col gap-3 rounded-2xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">{s.resumeTitle}</p>
                  <p className="text-xs text-muted-foreground">
                    Created {formatDate(s.createdAt)} · {s.views} {s.views === 1 ? "view" : "views"}
                    {s.expiresAt ? ` · ${s.state === "expired" ? "Expired" : "Expires"} ${formatDate(s.expiresAt)}` : ""}
                  </p>
                </div>
                <StatusBadge status={s.state} label={active ? "Active" : s.state === "revoked" ? "Turned off" : "Expired"} tone={active ? "good" : "muted"} />
              </div>
              {active && (
                <div className="flex flex-wrap items-center gap-2">
                  <CopyButton value={`${origin}${path}`} label="Copy link" />
                  <a href={path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-2 text-sm font-medium text-brand">
                    Open <ExternalLink className="size-3.5" />
                  </a>
                  <label className="flex items-center gap-2 text-sm sm:ml-auto">
                    <Switch checked={s.allowComments} disabled={pending} onCheckedChange={(v) => run(() => setResumeShareComments(s.id, v), { success: v ? "Comments on." : "Comments off." })} />
                    Allow comments
                  </label>
                  <ConfirmDialog
                    title="Turn off this link?"
                    name={s.resumeTitle}
                    description="Anyone with the link will no longer be able to open it."
                    confirmLabel="Turn off"
                    trigger={
                      <Button variant="ghost" size="sm" className="cursor-pointer rounded-full text-destructive">
                        Turn off
                      </Button>
                    }
                    onConfirm={async () => Boolean(await call(() => revokeResumeShare(s.id), "Link turned off."))}
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {s.state !== "revoked" && (
                  <ActionButton size="sm" variant="outline" onClick={() => setExtending(s)}>
                    <CalendarClock /> {active ? "Change expiry" : "Extend link"}
                  </ActionButton>
                )}
                <ConfirmDialog
                  title="Delete this link?"
                  name={s.resumeTitle}
                  description="The link stops working and its comments are removed."
                  confirmLabel="Delete link"
                  impact={s.comments.length ? [{ label: "Comments", count: s.comments.length }] : undefined}
                  trigger={
                    <Button variant="ghost" size="sm" className="cursor-pointer rounded-full text-destructive">
                      Delete link
                    </Button>
                  }
                  onConfirm={async () => Boolean(await call(() => deleteResumeShare(s.id), "Link deleted."))}
                />
              </div>
              {s.comments.length > 0 && (
                <ul className="flex flex-col gap-2 border-t pt-3">
                  {s.comments.map((c) => (
                    <li key={c.id} className={cn("flex flex-wrap items-start justify-between gap-2 rounded-xl bg-muted/60 p-3", c.resolved && "opacity-60")}>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          {c.author} <span className="text-xs font-normal text-muted-foreground">{formatDateTime(c.at)}</span>
                        </p>
                        <p className={cn("text-sm whitespace-pre-line wrap-break-word", c.resolved && "line-through")}>{c.body}</p>
                      </div>
                      <div className="flex items-center">
                        <ActionButton size="sm" variant="ghost" disabled={pending} onClick={() => run(() => resolveShareComment(c.id, !c.resolved))}>
                          {c.resolved ? <RotateCcw /> : <Check />} {c.resolved ? "Reopen" : "Resolve"}
                        </ActionButton>
                        <ConfirmDialog title="Delete this comment?" name={`Comment from ${c.author}`} onConfirm={async () => Boolean(await call(() => deleteShareComment(c.id), "Comment deleted."))} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {creating && <NewShare resumes={resumes} commentsVisible={commentsVisible} onClose={() => setCreating(false)} />}
      {extending && <ShareExpiry share={extending} onClose={() => setExtending(null)} />}
    </Panel>
  );
}

function NewShare({ resumes, commentsVisible, onClose }: { resumes: { id: string; title: string; hasFile: boolean }[]; commentsVisible: boolean; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [resumeId, setResumeId] = useState(resumes[0].id);
  const [days, setDays] = useState("30");
  const [comments, setComments] = useState(true);
  const resume = resumes.find((r) => r.id === resumeId);
  return (
    <FormDialog
      title="New share link"
      description="Anyone with the link can read this resume without signing in."
      onClose={onClose}
      submitLabel="Create link"
      pending={pending}
      error={error}
      onSubmit={() => run(() => createResumeShare(resumeId, { allowComments: comments, expiresInDays: Number(days) }), { success: "Share link created.", then: onClose })}
    >
      <SelectField label="Resume" value={resumeId} onChange={(e) => setResumeId(e.target.value)} options={resumes.map((r) => ({ value: r.id, label: r.title }))} />
      {resume?.hasFile && <p className="rounded-lg bg-chart-3/10 p-3 text-sm">The text from your uploaded file will be visible, including any phone number or email in it.</p>}
      <SelectField label="Link lasts" value={days} onChange={(e) => setDays(e.target.value)} options={["7", "30", "90"].map((d) => ({ value: d, label: `${d} days` }))} />
      <ToggleRow title="Allow comments" description={commentsVisible ? "Reviewers can leave feedback. Everyone with the link sees open comments until you resolve them." : "Reviewers can leave feedback only you can see."} checked={comments} onCheckedChange={setComments} />
    </FormDialog>
  );
}

function ShareExpiry({ share, onClose }: { share: ShareLink; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [days, setDays] = useState("30");
  return (
    <FormDialog
      title="Change link expiry"
      description={share.resumeTitle}
      onClose={onClose}
      submitLabel="Save expiry"
      pending={pending}
      error={error}
      onSubmit={() => run(() => setResumeShareExpiry(share.id, Number(days)), { success: (r) => `Link now expires ${formatDate(r.data.expiresAt)}.`, then: onClose })}
    >
      <SelectField label="Keep active for" value={days} onChange={(e) => setDays(e.target.value)} options={["7", "30", "90", "180"].map((d) => ({ value: d, label: `${d} days from today` }))} />
    </FormDialog>
  );
}
