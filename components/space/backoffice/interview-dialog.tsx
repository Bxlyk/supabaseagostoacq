"use client";

import { useState } from "react";
import { scheduleStaffInterview, updateInterview } from "@/lib/actions/backoffice";
import { fromZonedInput, toZonedInput } from "@/lib/backoffice/time";
import { AreaField, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";

const FORMATS = [
  { value: "video", label: "Video" },
  { value: "phone", label: "Phone" },
  { value: "onsite", label: "On site" },
];

export type InterviewDraft = { id: string; scheduledAt: string; durationMinutes: number; format: string; link: string | null; notes?: string | null };

export function InterviewDialog({
  applications,
  interview,
  day,
  onClose,
}: {
  applications?: { id: string; label: string }[];
  interview?: InterviewDraft;
  day?: string;
  onClose: () => void;
}) {
  const { pending, error, run } = useAction();
  const [applicationId, setApplicationId] = useState(applications?.[0]?.id ?? "");
  const [when, setWhen] = useState(interview ? toZonedInput(interview.scheduledAt) : day ? `${day}T10:00` : "");
  const [minutes, setMinutes] = useState(String(interview?.durationMinutes ?? 30));
  const [format, setFormat] = useState(interview?.format ?? "video");
  const [link, setLink] = useState(interview?.link ?? "");
  const [notes, setNotes] = useState(interview?.notes ?? "");
  const iso = fromZonedInput(when);
  const duration = Number(minutes);

  return (
    <FormDialog
      title={interview ? "Reschedule interview" : "Schedule interview"}
      description="Times are Central. The candidate and employer are notified."
      onClose={onClose}
      submitLabel={interview ? "Save" : "Schedule"}
      pending={pending}
      error={error}
      disabled={!iso || !(duration > 0 && duration <= 480) || (!interview && !applicationId)}
      onSubmit={() => {
        if (!iso) return;
        const input = { scheduledAt: iso, durationMinutes: duration, format, locationOrLink: link, notes };
        if (interview) run(() => updateInterview(interview.id, input), { success: "Interview rescheduled.", then: onClose });
        else run(() => scheduleStaffInterview(applicationId, input), { success: "Interview scheduled.", then: onClose });
      }}
    >
      {!interview && applications && applications.length > 1 && (
        <SelectField label="Candidate" value={applicationId} onChange={(e) => setApplicationId(e.target.value)} options={applications.map((a) => ({ value: a.id, label: a.label }))} />
      )}
      {!interview && applications?.length === 0 && <p className="text-sm text-muted-foreground">No candidates in review, interview or offer.</p>}
      <TextField label="Date and time (CT)" type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Minutes" type="number" min={5} max={480} step={5} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        <SelectField label="Format" value={format} onChange={(e) => setFormat(e.target.value)} options={FORMATS} />
      </div>
      <TextField label={format === "video" ? "Video link" : "Phone or location"} maxLength={500} value={link} onChange={(e) => setLink(e.target.value)} placeholder={format === "video" ? "https://meet.example.com/..." : ""} hint="The employer sees this." />
      <AreaField label="Notes for the candidate" rows={2} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} hint="The candidate sees these notes." />
    </FormDialog>
  );
}
