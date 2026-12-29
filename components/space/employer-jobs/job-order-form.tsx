"use client";

import { useState } from "react";
import { submitJobOrder, updateJobOrder, type JobOrderInput } from "@/lib/actions/employer";
import { formatDate, formatPay, humanize } from "@/lib/format";
import { JOB_TYPES, PAY_PERIODS, URGENCIES } from "@/lib/job-orders";
import { IntakeChoices, IntakeForm } from "@/components/space/forms-07/intake-form";
import { AreaField, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { LinkButton } from "@/components/space/kit/link-button";

type Draft = {
  title: string;
  jobType: string;
  openings: string;
  payMin: string;
  payMax: string;
  payPeriod: string;
  startDate: string;
  location: string;
  requirements: string;
  description: string;
  skills: string;
  urgency: string;
};

const num = (v: string) => (v.trim() === "" ? null : Number(v));

export function JobOrderForm({ jobOrderId, initial }: { jobOrderId?: string; initial?: JobOrderInput }) {
  const { pending, error, run } = useAction();
  const [doneId, setDoneId] = useState<string | null>(null);
  const [d, setD] = useState<Draft>({
    title: initial?.title ?? "",
    jobType: initial?.jobType ?? "",
    openings: String(initial?.openings ?? 1),
    payMin: initial?.payMin != null ? String(initial.payMin) : "",
    payMax: initial?.payMax != null ? String(initial.payMax) : "",
    payPeriod: initial?.payPeriod ?? "hour",
    startDate: initial?.startDate ?? "",
    location: initial?.location ?? "",
    requirements: initial?.requirements ?? "",
    description: initial?.description ?? "",
    skills: (initial?.requiredSkills ?? []).join(", "),
    urgency: initial?.urgency ?? "normal",
  });
  const set = (key: keyof Draft) => (value: string) => setD((p) => ({ ...p, [key]: value }));
  const bind = (key: keyof Draft) => ({ value: d[key], onChange: (e: { target: { value: string } }) => set(key)(e.target.value) });

  const openings = Number(d.openings);
  const payMin = num(d.payMin);
  const payMax = num(d.payMax);
  const payOk = (payMin == null || payMin >= 0) && (payMax == null || payMax >= 0) && (payMin == null || payMax == null || payMin <= payMax);
  const input: JobOrderInput = {
    title: d.title,
    jobType: d.jobType,
    openings,
    payMin,
    payMax,
    payPeriod: payMin != null || payMax != null ? d.payPeriod : null,
    startDate: d.startDate || null,
    location: d.location,
    requirements: d.requirements,
    description: d.description,
    requiredSkills: d.skills.split(",").map((s) => s.trim()).filter(Boolean),
    urgency: d.urgency,
  };

  const submit = () => {
    if (jobOrderId) run(() => updateJobOrder(jobOrderId, input), { then: () => setDoneId(jobOrderId) });
    else run(() => submitJobOrder(input), { then: (r) => setDoneId(r.data.jobOrderId) });
  };

  return (
    <IntakeForm
      submitLabel={jobOrderId ? "Save changes" : "Submit job order"}
      pending={pending}
      error={error}
      onSubmit={submit}
      done={
        doneId
          ? {
              title: jobOrderId ? "Changes saved" : "We're on it!",
              description: jobOrderId ? "Bria can see the updated details." : "Bria has your job order and will start sourcing candidates.",
              rows: [
                { label: "Role", value: d.title },
                { label: "Type", value: d.jobType },
                { label: "Openings", value: d.openings },
                { label: "Pay", value: formatPay(payMin, payMax, input.payPeriod ?? null) },
                { label: "Start", value: d.startDate ? formatDate(d.startDate) : null },
              ],
              actions: (
                <>
                  <LinkButton href={`/employer/jobs/${doneId}`}>View job order</LinkButton>
                  <LinkButton href="/employer/jobs" variant="outline">
                    All job orders
                  </LinkButton>
                </>
              ),
            }
          : null
      }
      steps={[
        {
          eyebrow: "Role",
          title: "Who are you hiring?",
          valid: d.title.trim().length >= 2 && Boolean(d.jobType),
          content: (
            <>
              <TextField label="Job title" placeholder="Warehouse Lead" maxLength={200} {...bind("title")} />
              <IntakeChoices label="Job type" value={d.jobType} onChange={set("jobType")} options={JOB_TYPES.map((t) => ({ value: t, label: t }))} />
            </>
          ),
        },
        {
          eyebrow: "Pay and openings",
          title: "How many, and at what pay?",
          valid: openings >= 1 && openings <= 500 && payOk,
          content: (
            <>
              <TextField label="Openings" type="number" min={1} max={500} step={1} {...bind("openings")} />
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Minimum pay ($)" type="number" min={0} step="0.01" inputMode="decimal" {...bind("payMin")} />
                <TextField label="Maximum pay ($)" type="number" min={0} step="0.01" inputMode="decimal" {...bind("payMax")} />
                <SelectField label="Pay period" options={PAY_PERIODS.map((p) => ({ value: p, label: `Per ${p}` }))} {...bind("payPeriod")} />
              </div>
              {!payOk && <p className="text-sm text-destructive">Minimum pay can&apos;t be more than maximum pay.</p>}
            </>
          ),
        },
        {
          eyebrow: "Timing",
          title: "When and where?",
          valid: Boolean(d.urgency),
          content: (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Start date" type="date" {...bind("startDate")} />
                <TextField label="Location" placeholder="Chicago, IL" maxLength={200} {...bind("location")} />
              </div>
              <IntakeChoices
                label="Urgency"
                value={d.urgency}
                onChange={set("urgency")}
                className="sm:grid-cols-3"
                options={URGENCIES.map((u) => ({ value: u, label: humanize(u) }))}
              />
            </>
          ),
        },
        {
          eyebrow: "Requirements",
          title: "What does the role need?",
          valid: true,
          content: (
            <>
              <TextField label="Required skills" hint="Separate skills with commas." placeholder="Forklift, OSHA" {...bind("skills")} />
              <AreaField label="Requirements" placeholder="Certifications, shifts, experience" {...bind("requirements")} />
              <AreaField label="Description" placeholder="What the day-to-day looks like" {...bind("description")} />
            </>
          ),
        },
      ]}
    />
  );
}
