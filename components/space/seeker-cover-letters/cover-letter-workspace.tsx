"use client";

import { useState } from "react";
import { Check, Link2, Plus, Sparkles } from "lucide-react";
import { deleteCoverLetter, generateCoverLetter, saveCoverLetter } from "@/lib/actions/seeker-tools";
import { createCoverLetter, linkCoverLetter } from "@/lib/actions/seeker-workspace";
import { formatDate } from "@/lib/format";
import type { JobOption } from "@/lib/seeker/practice-data";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { ActionButton, AreaField, CopyButton, FormError, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { AiNote, StatusBadge } from "@/components/space/kit/page";
import { SplitWorkspace, dotClasses, toneClasses, type Tone } from "@/components/space/note-application-01/split-workspace";

export type CoverLetter = {
  id: string;
  title: string;
  body: string;
  tone: string;
  jobTitle: string | null;
  company: string | null;
  source: string;
  /** `match:<id>`, `app:<id>` or empty. */
  link: string;
  updatedAt: string;
};

const TONES: { id: string; label: string; color: Tone }[] = [
  { id: "professional", label: "Professional", color: "blue" },
  { id: "warm", label: "Warm", color: "amber" },
  { id: "concise", label: "Concise", color: "teal" },
];
function linkOf(value: string) {
  const [kind, id] = value.split(":");
  return { jobMatchId: kind === "match" ? id : undefined, applicationId: kind === "app" ? id : undefined };
}

const colorOf = (tone: string) => TONES.find((t) => t.id === tone)?.color ?? "primary";

function TonePicker({ value, onChange }: { value: string; onChange: (tone: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Tone</span>
      <div role="radiogroup" aria-label="Tone" className="flex flex-wrap gap-3">
        {TONES.map((tone) => (
          <button key={tone.id} type="button" role="radio" aria-checked={value === tone.id} onClick={() => onChange(tone.id)} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-1 text-sm">
            <span className={cn("flex size-8 items-center justify-center rounded-full", dotClasses[tone.color])}>
              {value === tone.id && <Check size={18} className="text-white" />}
            </span>
            {tone.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CoverLetterWorkspace({ letters, jobs, initialJob }: { letters: CoverLetter[]; jobs: JobOption[]; initialJob: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(letters[0]?.id ?? null);
  const [adding, setAdding] = useState(Boolean(initialJob));
  const selected = letters.find((l) => l.id === selectedId) ?? letters[0] ?? null;
  const addButton = (
    <Button type="button" onClick={() => setAdding(true)} className="cursor-pointer rounded-full px-4">
      <Plus /> New letter
    </Button>
  );

  return (
    <>
      {selected ? (
        <SplitWorkspace
          items={letters.map((l) => ({
            id: l.id,
            title: l.title,
            meta: formatDate(l.updatedAt),
            tone: colorOf(l.tone),
            badge: l.source === "ai" ? <Sparkles className="size-3.5" aria-label="AI draft" /> : null,
          }))}
          selectedId={selected.id}
          onSelect={setSelectedId}
          listTitle="All letters"
          searchLabel="Search letters"
          title="Edit letter"
          actions={addButton}
        >
          <LetterEditor key={selected.id} letter={selected} jobs={jobs} onDeleted={() => setSelectedId(null)} />
        </SplitWorkspace>
      ) : (
        <EmptyState title="No cover letters yet" description="Draft one for a job match or application, or write your own." action={{ label: "New letter", onClick: () => setAdding(true) }} />
      )}
      <NewLetterDialog
        open={adding}
        onOpenChange={setAdding}
        jobs={jobs}
        initialJob={initialJob}
        onCreated={(id) => {
          setSelectedId(id);
          setAdding(false);
        }}
      />
    </>
  );
}

function LetterEditor({ letter, jobs, onDeleted }: { letter: CoverLetter; jobs: JobOption[]; onDeleted: () => void }) {
  const { pending, error, run, call } = useAction();
  const [title, setTitle] = useState(letter.title);
  const [body, setBody] = useState(letter.body);
  const [tone, setTone] = useState(letter.tone);
  const [jobTitle, setJobTitle] = useState(letter.jobTitle ?? "");
  const [company, setCompany] = useState(letter.company ?? "");

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveCoverLetter({ title, body, tone, jobTitle, company }, letter.id), { success: "Letter saved." });
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={letter.source} label={letter.source === "ai" ? "AI draft" : "Written by you"} tone={letter.source === "ai" ? "info" : "muted"} />
        {letter.link && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Link2 className="size-3.5" /> Linked to {letter.link.startsWith("match:") ? "a job match" : "an application"}
          </span>
        )}
      </div>
      <SelectField
        label="Linked job"
        value={letter.link}
        disabled={pending}
        options={[
          { value: "", label: "Not linked" },
          ...(letter.link && !jobs.some((j) => j.value === letter.link) ? [{ value: letter.link, label: "Current job" }] : []),
          ...jobs,
        ]}
        onChange={(e) => {
          const next = e.target.value;
          const picked = jobs.find((j) => j.value === next);
          run(() => linkCoverLetter(letter.id, linkOf(next)), {
            success: next ? "Letter linked." : "Letter unlinked.",
            then: () => {
              if (picked && !jobTitle.trim()) setJobTitle(picked.title);
              if (picked && !company.trim()) setCompany(picked.company);
            },
          });
        }}
      />
      <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Job title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={200} />
        <TextField label="Company" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={200} />
      </div>
      <Textarea aria-label="Letter" rows={14} maxLength={20000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your letter" className={cn("min-h-72 w-full p-5 focus-visible:ring-0", toneClasses[colorOf(tone)])} />
      <TonePicker value={tone} onChange={setTone} />
      {letter.source === "ai" && <AiNote />}
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton type="submit" pending={pending}>
          Save letter
        </ActionButton>
        <CopyButton value={body} />
        <ConfirmDialog
          title="Delete this cover letter?"
          name={letter.title}
          onConfirm={async () => {
            const result = await call(() => deleteCoverLetter(letter.id), "Letter deleted.");
            if (result) onDeleted();
            return Boolean(result);
          }}
        />
      </div>
    </form>
  );
}

function NewLetterDialog({
  open,
  onOpenChange,
  jobs,
  initialJob,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobs: JobOption[];
  initialJob: string;
  onCreated: (id: string) => void;
}) {
  const { pending, error, run } = useAction();
  const [job, setJob] = useState(jobs.some((j) => j.value === initialJob) ? initialJob : (jobs[0]?.value ?? ""));
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [tone, setTone] = useState("professional");
  const picked = jobs.find((j) => j.value === job);

  const generate = () => {
    run(
      () =>
        generateCoverLetter({
          ...linkOf(job),
          jobTitle,
          company,
          jobDescription: description,
          tone,
        }),
      { success: "Draft ready.", then: (r) => onCreated(r.data.coverLetterId) },
    );
  };
  const blank = () => {
    const t = picked?.title ?? jobTitle;
    const c = picked?.company ?? company;
    run(() => createCoverLetter({ title: [t, c].filter(Boolean).join(" at ") || "New cover letter", body: "", tone, jobTitle: t, company: c, ...linkOf(job) }), {
      success: "Letter created.",
      then: (r) => onCreated(r.data.coverLetterId),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New cover letter</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            generate();
          }}
        >
          <SelectField label="Job" value={job} onChange={(e) => setJob(e.target.value)} options={[...jobs, { value: "", label: "Another job" }]} />
          {!job && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Job title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required />
              <TextField label="Company" value={company} onChange={(e) => setCompany(e.target.value)} required />
            </div>
          )}
          <AreaField label="Job description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          <TonePicker value={tone} onChange={setTone} />
          <AiNote />
          <FormError message={error} />
          <DialogFooter className="pt-2">
            <ActionButton variant="outline" onClick={blank} disabled={pending}>
              Write my own
            </ActionButton>
            <ActionButton type="submit" pending={pending}>
              {!pending && <Sparkles />} Generate draft
            </ActionButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
