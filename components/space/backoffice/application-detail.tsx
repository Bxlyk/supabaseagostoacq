"use client";

import { useState } from "react";
import { CalendarPlus, ExternalLink, FileText, History, Send, ShieldCheck, Sparkles, StickyNote } from "lucide-react";
import { saveStaffNote, setApplicationStatus } from "@/lib/actions/applications";
import { submitCandidate, updateRecruiterNote, withdrawReview } from "@/lib/actions/backoffice";
import { draftRedactedResume, getResumeFileUrl, saveRedactedResume } from "@/lib/actions/resumes";
import { formatDateTime, humanize } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { MessageButton } from "@/components/space/backoffice/conversation-button";
import { InterviewDialog } from "@/components/space/backoffice/interview-dialog";
import { CandidateCard, CandidateTabs, SkillChips } from "@/components/space/candidate-profile/candidate-profile";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { ActionButton, AreaField, FormError, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { LinkButton } from "@/components/space/kit/link-button";
import { StatusBadge } from "@/components/space/kit/page";
import { initialsOf } from "@/components/space/portal-shell/nav-icons";
import { LabelValueCard, SectionHeader, TabFooter } from "@/components/space/user-profile-02/shared";

const MOVABLE = ["applied", "reviewing", "interview", "offer", "declined", "withdrawn"];

export type ApplicationDetailData = {
  id: string;
  seekerId: string;
  name: string;
  code: string;
  email: string;
  phone: string | null;
  title: string;
  company: string;
  jobOrderId: string | null;
  status: string;
  seekerNote: string | null;
  staffNote: string;
  skills: string[];
  match: { percentage: number | null; tag: string | null; hits: string[]; gaps: string[] } | null;
  review: { id: string; decision: string; recruiterNote: string | null; clientNote: string | null; reviewedAt: string | null } | null;
  redacted: string | null;
  hasRedactedFile: boolean;
  resume: { id: string; title: string; score: number | null; hasFile: boolean } | null;
  history: { id: string; from: string | null; to: string; at: string }[];
  interviews: { id: string; at: string; status: string; format: string }[];
  isAdmin: boolean;
};

export function ApplicationDetail({ app }: { app: ApplicationDetailData }) {
  const { pending, run } = useAction();
  const [status, setStatus] = useState(app.status);
  const [seen, setSeen] = useState(app.status);
  if (seen !== app.status) {
    setSeen(app.status);
    setStatus(app.status);
  }
  const [dialog, setDialog] = useState<"submit" | "interview" | null>(null);
  const hired = app.status === "hired";
  const closed = hired || app.status === "declined" || app.status === "withdrawn";
  const withdrawn = app.review?.decision === "withdrawn";

  return (
    <div className="flex w-full flex-col gap-6 lg:flex-row">
      <CandidateCard
        code={app.code}
        role={app.title}
        subtitle={`${app.name} · ${app.company}`}
        badge="Staff view"
        avatar={<span className="text-2xl font-semibold">{initialsOf(app.name, app.email)}</span>}
        footer={
          <>
            {!hired && (
              <div className="flex items-end gap-2">
                <SelectField label="Stage" className="flex-1" value={status} onChange={(e) => setStatus(e.target.value)} options={MOVABLE.map((s) => ({ value: s, label: humanize(s) }))} />
                <ActionButton className="h-10" pending={pending} disabled={status === app.status} onClick={() => run(() => setApplicationStatus(app.id, status), { success: "Stage updated." })}>
                  Move
                </ActionButton>
              </div>
            )}
            {app.jobOrderId && (!app.review || withdrawn) && !closed && (
              <ActionButton onClick={() => setDialog("submit")}>
                <Send /> {withdrawn ? "Resubmit to employer" : "Submit to employer"}
              </ActionButton>
            )}
            {!hired && (
              <ActionButton variant="outline" onClick={() => setDialog("interview")}>
                <CalendarPlus /> Schedule interview
              </ActionButton>
            )}
            {app.isAdmin && ["reviewing", "interview", "offer"].includes(app.status) && app.jobOrderId && (
              <LinkButton href={`/admin/hires?q=${encodeURIComponent(app.code)}`} variant="outline">
                Mark as hired
              </LinkButton>
            )}
            <MessageButton ownerId={app.seekerId} label="Message candidate" />
            <LinkButton href={`/staff/people/${app.seekerId}`} variant="ghost">
              View profile
            </LinkButton>
            {app.jobOrderId && (
              <LinkButton href={`/staff/job-orders/${app.jobOrderId}`} variant="ghost">
                View job order
              </LinkButton>
            )}
          </>
        }
      >
        <LabelValueCard label="Email" value={app.email} />
        {app.phone && <LabelValueCard label="Phone" value={app.phone} />}
        {app.match ? (
          <>
            <LabelValueCard label="Match" value={`${app.match.percentage ?? "—"}%${app.match.tag ? ` · ${app.match.tag}` : ""}`} />
            <SkillChips label="Matching skills" items={app.match.hits} />
            <SkillChips label="Gaps" items={app.match.gaps} tone="gap" />
          </>
        ) : (
          <SkillChips label="Skills" items={app.skills} />
        )}
      </CandidateCard>

      <CandidateTabs
        tabs={[
          { id: "review", label: "Employer review", icon: Send, content: <ReviewTab app={app} /> },
          { id: "resume", label: "Redacted resume", icon: ShieldCheck, content: <RedactedTab app={app} /> },
          { id: "notes", label: "Notes", icon: StickyNote, content: <NotesTab app={app} /> },
          {
            id: "history",
            label: "History",
            icon: History,
            content: (
              <div className="flex flex-col gap-6 p-5 sm:p-6">
                <div className="flex flex-col gap-3">
                  <SectionHeader title="Interviews" description="Scheduled for this application." />
                  {app.interviews.length === 0 && <p className="text-sm text-muted-foreground">No interviews yet.</p>}
                  {app.interviews.map((i) => (
                    <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
                      <span>{humanize(i.format)} · {formatDateTime(i.at)}</span>
                      <StatusBadge status={i.status} />
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-3">
                  <SectionHeader title="Stage changes" description="Recorded automatically." />
                  {app.history.length === 0 && <p className="text-sm text-muted-foreground">No changes yet.</p>}
                  <ol className="flex flex-col gap-2">
                    {app.history.map((h) => (
                      <li key={h.id} className="flex flex-wrap justify-between gap-2 text-sm">
                        <span>{h.from ? `${humanize(h.from)} → ` : ""}{humanize(h.to)}</span>
                        <span className="text-muted-foreground">{formatDateTime(h.at)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            ),
          },
        ]}
      />
      {dialog === "submit" && <SubmitDialog app={app} onClose={() => setDialog(null)} />}
      {dialog === "interview" && <InterviewDialog applications={[{ id: app.id, label: app.name }]} onClose={() => setDialog(null)} />}
    </div>
  );
}

function SubmitDialog({ app, onClose }: { app: ApplicationDetailData; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [note, setNote] = useState(app.review?.recruiterNote ?? "");
  return (
    <FormDialog
      title="Submit to employer"
      description={`${app.company} will see ${app.code} only.`}
      onClose={onClose}
      submitLabel="Submit"
      pending={pending}
      error={error}
      onSubmit={() => run(() => submitCandidate(app.id, note), { success: "Candidate submitted.", then: onClose })}
    >
      {!app.redacted && <p className="rounded-lg bg-chart-3/10 p-3 text-sm">No redacted resume is saved yet. Add one so the employer can read it.</p>}
      <AreaField label="Recruiter note for the employer" hint="Don't include the candidate's name or contact details." maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

function ReviewTab({ app }: { app: ApplicationDetailData }) {
  const r = app.review;
  return (
    <div className="flex flex-col gap-4 p-5 sm:p-6">
      <SectionHeader title="Employer review" description={`What ${app.company} saw and decided.`} />
      {!r ? (
        <p className="text-sm text-muted-foreground">This candidate hasn&apos;t been submitted to the employer.</p>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <StatusBadge status={r.decision} />
            {r.reviewedAt && <span className="text-sm text-muted-foreground">{formatDateTime(r.reviewedAt)}</span>}
          </div>
          <LabelValueCard label="Recruiter note" value={r.recruiterNote || "None"} valueClassName="text-sm whitespace-pre-line" />
          {r.decision === "pending" && <ReviewActions review={r} code={app.code} />}
          <LabelValueCard label="Employer's note" value={r.clientNote || "None"} valueClassName="text-sm whitespace-pre-line" />
        </>
      )}
    </div>
  );
}

function ReviewActions({ review, code }: { review: NonNullable<ApplicationDetailData["review"]>; code: string }) {
  const { call } = useAction();
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton size="sm" variant="outline" onClick={() => setEditing(true)}>
        Edit note
      </ActionButton>
      <ConfirmDialog
        title="Withdraw this review?"
        name={code}
        description="The employer will no longer see this candidate. You can resubmit later."
        confirmLabel="Withdraw"
        trigger={
          <Button variant="ghost" size="sm" className="cursor-pointer rounded-full text-destructive">
            Withdraw review
          </Button>
        }
        onConfirm={async () => Boolean(await call(() => withdrawReview(review.id), "Review withdrawn."))}
      />
      {editing && <NoteDialog review={review} onClose={() => setEditing(false)} />}
    </div>
  );
}

function NoteDialog({ review, onClose }: { review: NonNullable<ApplicationDetailData["review"]>; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [note, setNote] = useState(review.recruiterNote ?? "");
  return (
    <FormDialog
      title="Edit employer-facing note"
      onClose={onClose}
      submitLabel="Save note"
      pending={pending}
      error={error}
      onSubmit={() => run(() => updateRecruiterNote(review.id, note), { success: "Note saved.", then: onClose })}
    >
      <AreaField label="Note for the employer" hint="Don't include the candidate's name or contact details." maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

function RedactedTab({ app }: { app: ApplicationDetailData }) {
  const { pending, error, run } = useAction();
  const file = useAction();
  const [text, setText] = useState(app.redacted ?? "");
  const [upload, setUpload] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const save = () => {
    const form = new FormData();
    form.set("seeker_id", app.seekerId);
    form.set("text", text);
    if (upload) form.set("file", upload);
    run(() => saveRedactedResume(form), { success: "Redacted resume saved.", then: () => setUpload(null) });
  };
  return (
    <>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <SectionHeader title="Redacted resume" description="The only resume employers can open. Remove names, contact details and links." />
        <div className="flex flex-wrap gap-2">
          <ActionButton variant="outline" disabled={pending} onClick={() => run(() => draftRedactedResume(app.seekerId), { success: "Draft ready. Check it before saving.", then: (r) => setText(r.data.draft) })}>
            <Sparkles /> Draft from resume
          </ActionButton>
          {app.resume?.hasFile &&
            (url ? (
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand">
                Open original <ExternalLink className="size-4" />
              </a>
            ) : (
              <ActionButton variant="outline" pending={file.pending} onClick={() => file.run(() => getResumeFileUrl(app.resume!.id), { then: (r) => setUrl(r.data.url) })}>
                <FileText /> Get original file
              </ActionButton>
            ))}
        </div>
        <AreaField label="Redacted text" rows={14} value={text} onChange={(e) => setText(e.target.value)} />
        <TextField label="Redacted file (optional)" type="file" accept="application/pdf,text/plain" hint={app.hasRedactedFile ? "A file is already saved. Uploading replaces it." : "PDF or text."} onChange={(e) => setUpload(e.target.files?.[0] ?? null)} />
        <FormError message={error} />
      </div>
      <TabFooter note={app.resume ? `Primary resume: ${app.resume.title}${app.resume.score != null ? ` · score ${app.resume.score}` : ""}` : "No primary resume."}>
        <ActionButton pending={pending} disabled={!text.trim()} onClick={save}>
          Save redacted resume
        </ActionButton>
      </TabFooter>
    </>
  );
}

function NotesTab({ app }: { app: ApplicationDetailData }) {
  const { pending, error, run } = useAction();
  const [notes, setNotes] = useState(app.staffNote);
  return (
    <>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <SectionHeader title="Staff notes" description="Only staff and admins can read these." />
        <AreaField label="Notes" rows={8} maxLength={10000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <FormError message={error} />
        {app.seekerNote && <LabelValueCard label="Candidate's own note" value={app.seekerNote} valueClassName="text-sm whitespace-pre-line" />}
      </div>
      <TabFooter note="Never shown to the candidate or employer.">
        <ActionButton pending={pending} disabled={notes === app.staffNote} onClick={() => run(() => saveStaffNote(app.id, notes), { success: "Notes saved." })}>
          Save notes
        </ActionButton>
      </TabFooter>
    </>
  );
}
