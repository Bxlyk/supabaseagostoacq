"use client";

import { useState } from "react";
import { scheduleInterview } from "@/app/staff/actions";
import { rescheduleInterview } from "@/lib/actions/applications";
import { fromZonedInput, toZonedInput } from "@/lib/backoffice/time";
import { SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";

const FORMATS = [
  { value: "video", label: "Video" },
  { value: "phone", label: "Phone" },
  { value: "onsite", label: "On site" },
];

export type InterviewDraft = { id: string; scheduledAt: string; durationMinutes: number; format: string; link: string | null };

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
        if (interview) run(() => rescheduleInterview(interview.id, { scheduledAt: iso, durationMinutes: duration, link }), { success: "Interview rescheduled.", then: onClose });
        else run(() => scheduleInterview({ applicationId, scheduledAt: iso, durationMinutes: duration, format, link }), { success: "Interview scheduled.", then: onClose });
      }}
    >
      {!interview && applications && applications.length > 1 && (
        <SelectField label="Candidate" value={applicationId} onChange={(e) => setApplicationId(e.target.value)} options={applications.map((a) => ({ value: a.id, label: a.label }))} />
      )}
      {!interview && applications?.length === 0 && <p className="text-sm text-muted-foreground">No candidates in review, interview or offer.</p>}
      <TextField label="Date and time (CT)" type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Minutes" type="number" min={5} max={480} step={5} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        {!interview && <SelectField label="Format" value={format} onChange={(e) => setFormat(e.target.value)} options={FORMATS} />}
      </div>
      <TextField label={format === "video" ? "Video link" : "Phone or location"} maxLength={500} value={link} onChange={(e) => setLink(e.target.value)} placeholder={format === "video" ? "https://meet.example.com/..." : ""} />
    </FormDialog>
  );
}
