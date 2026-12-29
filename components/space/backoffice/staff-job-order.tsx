"use client";

import { useState } from "react";
import { Pencil, Plus, UserPlus } from "lucide-react";
import { addCandidateToJobOrder, assignClientRecruiter, assignJobOrder, cancelStaffJobOrder, createStaffJobOrder, updateStaffJobOrder } from "@/lib/actions/backoffice";
import type { JobOrderInput } from "@/lib/actions/job-order-input";
import { JOB_TYPES, PAY_PERIODS, URGENCIES } from "@/lib/actions/validate";
import { humanize } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { SeekerPicker, type SeekerChoice } from "@/components/space/backoffice/seeker-picker";
import { AssigneePicker, type Teammate } from "@/components/space/combobox-11/assignee-picker";
import { ActionButton, AreaField, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";

type Employer = { id: string; company: string; assignedStaffId: string | null };

export function NewStaffJobOrder({ employers, staff }: { employers: Employer[]; staff: Teammate[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton onClick={() => setOpen(true)} disabled={employers.length === 0}>
        <Plus /> New job order
      </ActionButton>
      {open && <JobOrderDialog employers={employers} staff={staff} onClose={() => setOpen(false)} />}
    </>
  );
}

export function EditStaffJobOrder({ id, initial }: { id: string; initial: JobOrderInput }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton variant="outline" onClick={() => setOpen(true)}>
        <Pencil /> Edit job order
      </ActionButton>
      {open && <JobOrderDialog id={id} initial={initial} onClose={() => setOpen(false)} />}
    </>
  );
}

const num = (v: string) => (v.trim() === "" ? null : Number(v));

function JobOrderDialog({ id, initial, employers = [], staff = [], onClose }: { id?: string; initial?: JobOrderInput; employers?: Employer[]; staff?: Teammate[]; onClose: () => void }) {
  const { pending, error, run, router } = useAction();
  const [clientId, setClientId] = useState(employers[0]?.id ?? "");
  const [recruiter, setRecruiter] = useState<string | null>(employers[0]?.assignedStaffId ?? null);
  const [status, setStatus] = useState<"received" | "sourcing">("received");
  const [f, setF] = useState({
    title: initial?.title ?? "",
    jobType: initial?.jobType || "Full-time",
    openings: String(initial?.openings ?? 1),
    payMin: initial?.payMin?.toString() ?? "",
    payMax: initial?.payMax?.toString() ?? "",
    payPeriod: initial?.payPeriod ?? "hour",
    startDate: initial?.startDate ?? "",
    location: initial?.location ?? "",
    urgency: initial?.urgency ?? "normal",
    skills: (initial?.requiredSkills ?? []).join(", "),
    requirements: initial?.requirements ?? "",
    description: initial?.description ?? "",
  });
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [key]: e.target.value }));

  const submit = () => {
    const payMin = num(f.payMin);
    const payMax = num(f.payMax);
    const input: JobOrderInput = {
      title: f.title,
      jobType: f.jobType,
      openings: Number(f.openings),
      payMin,
      payMax,
      payPeriod: payMin == null && payMax == null ? null : f.payPeriod,
      startDate: f.startDate || null,
      location: f.location,
      urgency: f.urgency,
      requiredSkills: f.skills.split(","),
      requirements: f.requirements,
      description: f.description,
    };
    if (id) run(() => updateStaffJobOrder(id, input), { success: "Job order saved.", then: onClose });
    else
      run(() => createStaffJobOrder({ ...input, clientId, assignedStaffId: recruiter, status }), {
        success: (r) => `Job order created${r.data.matches ? ` · ${r.data.matches} seekers matched` : ""}.`,
        then: (r) => router.push(`/staff/job-orders/${r.data.jobOrderId}`),
      });
  };

  return (
    <FormDialog title={id ? "Edit job order" : "New job order"} onClose={onClose} onSubmit={submit} submitLabel={id ? "Save job order" : "Create job order"} pending={pending} error={error} disabled={!f.title.trim()}>
      {!id && (
        <>
          <SelectField
            label="Employer"
            value={clientId}
            options={employers.map((e) => ({ value: e.id, label: e.company }))}
            onChange={(e) => {
              setClientId(e.target.value);
              setRecruiter(employers.find((x) => x.id === e.target.value)?.assignedStaffId ?? null);
            }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <AssigneePicker label="Recruiter" className="max-w-none" people={staff} value={recruiter} onChange={setRecruiter} />
            <SelectField label="Start as" value={status} onChange={(e) => setStatus(e.target.value as "received" | "sourcing")} options={["received", "sourcing"].map((s) => ({ value: s, label: humanize(s) }))} />
          </div>
        </>
      )}
      <TextField label="Job title" required maxLength={200} value={f.title} onChange={set("title")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Job type" value={f.jobType} onChange={set("jobType")} options={JOB_TYPES} />
        <TextField label="Openings" type="number" min={1} max={500} required value={f.openings} onChange={set("openings")} />
        <TextField label="Minimum pay ($)" type="number" min={0} step="0.01" value={f.payMin} onChange={set("payMin")} />
        <TextField label="Maximum pay ($)" type="number" min={0} step="0.01" value={f.payMax} onChange={set("payMax")} />
        <SelectField label="Pay period" value={f.payPeriod} onChange={set("payPeriod")} options={PAY_PERIODS.map((p) => ({ value: p, label: `Per ${p}` }))} />
        <SelectField label="Urgency" value={f.urgency} onChange={set("urgency")} options={URGENCIES.map((u) => ({ value: u, label: humanize(u) }))} />
        <TextField label="Start date" type="date" value={f.startDate} onChange={set("startDate")} />
        <TextField label="Location" maxLength={200} value={f.location} onChange={set("location")} />
      </div>
      <TextField label="Required skills" hint="Separate skills with commas." value={f.skills} onChange={set("skills")} />
      <AreaField label="Requirements" rows={3} value={f.requirements} onChange={set("requirements")} />
      <AreaField label="Description" rows={3} value={f.description} onChange={set("description")} />
    </FormDialog>
  );
}

export function JobOrderRecruiter({ id, staff, value }: { id: string; staff: Teammate[]; value: string | null }) {
  const { pending, run } = useAction();
  return (
    <AssigneePicker
      label="Recruiter"
      people={staff}
      value={value}
      disabled={pending}
      onChange={(next) => run(() => assignJobOrder(id, next), { success: next ? "Recruiter assigned." : "Recruiter removed." })}
    />
  );
}

export function ClientRecruiter({ id, staff, value }: { id: string; staff: Teammate[]; value: string | null }) {
  const { pending, run } = useAction();
  return (
    <AssigneePicker
      label="Account recruiter"
      people={staff}
      value={value}
      disabled={pending}
      onChange={(next) => run(() => assignClientRecruiter(id, next), { success: next ? "Recruiter assigned." : "Recruiter removed." })}
    />
  );
}

export function CancelStaffJobOrder({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="ghost" className="cursor-pointer rounded-full text-destructive" onClick={() => setOpen(true)}>
        Cancel order
      </Button>
      {open && <CancelDialog id={id} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

function CancelDialog({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [reason, setReason] = useState("");
  return (
    <FormDialog
      title="Cancel job order"
      description={title}
      onClose={onClose}
      submitLabel="Cancel job order"
      pending={pending}
      error={error}
      disabled={!reason.trim()}
      onSubmit={() => run(() => cancelStaffJobOrder(id, reason), { success: "Job order cancelled.", then: onClose })}
    >
      <AreaField label="Reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormDialog>
  );
}

export function AddCandidate({ jobOrderId }: { jobOrderId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton size="sm" variant="outline" onClick={() => setOpen(true)}>
        <UserPlus /> Add candidate
      </ActionButton>
      {open && <AddCandidateDialog jobOrderId={jobOrderId} onClose={() => setOpen(false)} />}
    </>
  );
}

function AddCandidateDialog({ jobOrderId, onClose }: { jobOrderId: string; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [seeker, setSeeker] = useState<SeekerChoice | null>(null);
  return (
    <FormDialog
      title="Add a candidate"
      description="The candidate joins this role's pipeline as Reviewing."
      onClose={onClose}
      submitLabel="Add to pipeline"
      pending={pending}
      error={error}
      disabled={!seeker}
      onSubmit={() => seeker && run(() => addCandidateToJobOrder(jobOrderId, seeker.id), { success: `${seeker.name} added to the pipeline.`, then: onClose })}
    >
      <SeekerPicker value={seeker} onChange={setSeeker} />
    </FormDialog>
  );
}

export function AddMatch({ jobOrderId, seekerId, name }: { jobOrderId: string; seekerId: string; name: string }) {
  const { pending, run } = useAction();
  return (
    <ActionButton size="sm" variant="ghost" pending={pending} aria-label={`Add ${name} to pipeline`} onClick={() => run(() => addCandidateToJobOrder(jobOrderId, seekerId), { success: `${name} added to the pipeline.` })}>
      {!pending && <UserPlus />}
    </ActionButton>
  );
}
