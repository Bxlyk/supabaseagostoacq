"use client";

import { useState } from "react";
import { changePlacementStatus, setPlacementRates } from "@/lib/actions/billing";
import { PAY_PERIODS } from "@/lib/actions/validate";
import { ActionButton, AreaField, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";

export const PLACEMENT_STATUSES = [
  { value: "started", label: "Started" },
  { value: "did_not_start", label: "Did not start" },
  { value: "left_during_guarantee", label: "Left during guarantee" },
  { value: "converted", label: "Converted" },
  { value: "ended", label: "Ended" },
];

export type PlacementRates = { id: string; name: string; billRate: number | null; payRate: number | null; payPeriod: string | null; hourly: boolean };

export function PlacementRatesButton({ placement, label = "Edit rates", size }: { placement: PlacementRates; label?: string; size?: "sm" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton variant="outline" size={size} onClick={() => setOpen(true)}>
        {label}
      </ActionButton>
      {open && <RatesDialog placement={placement} onClose={() => setOpen(false)} />}
    </>
  );
}

const amount = (v: string) => (v.trim() === "" ? null : Number(v));

function RatesDialog({ placement: p, onClose }: { placement: PlacementRates; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [bill, setBill] = useState(p.billRate?.toString() ?? "");
  const [pay, setPay] = useState(p.payRate?.toString() ?? "");
  const [period, setPeriod] = useState(p.payPeriod ?? "");
  return (
    <FormDialog
      title="Placement rates"
      description={`${p.name}. Empty fields keep their current value.`}
      onClose={onClose}
      submitLabel="Save rates"
      pending={pending}
      error={error}
      disabled={!bill.trim() && !pay.trim() && !period}
      onSubmit={() => run(() => setPlacementRates(p.id, { billRate: amount(bill), payRate: amount(pay), payPeriod: period || null }), { success: "Rates saved.", then: onClose })}
    >
      {p.hourly && <TextField label="Bill rate per hour ($)" type="number" min={0} step="0.01" value={bill} onChange={(e) => setBill(e.target.value)} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Pay rate ($)" type="number" min={0} step="0.01" value={pay} onChange={(e) => setPay(e.target.value)} />
        <SelectField label="Pay period" value={period} onChange={(e) => setPeriod(e.target.value)} options={[{ value: "", label: "Not set" }, ...PAY_PERIODS.map((v) => ({ value: v, label: `Per ${v}` }))]} />
      </div>
    </FormDialog>
  );
}

export function PlacementStatusButton({ id, name, status }: { id: string; name: string; status: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton variant="outline" onClick={() => setOpen(true)}>
        Change status
      </ActionButton>
      {open && <StatusDialog id={id} name={name} current={status} onClose={() => setOpen(false)} />}
    </>
  );
}

function StatusDialog({ id, name, current, onClose }: { id: string; name: string; current: string; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [status, setStatus] = useState(current);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  return (
    <FormDialog
      title="Change placement status"
      description={name}
      onClose={onClose}
      submitLabel="Save status"
      pending={pending}
      error={error}
      onSubmit={() => run(() => changePlacementStatus(id, { status, statusDate: date || null, note }), { success: "Placement updated.", then: onClose })}
    >
      <SelectField label="Placement status" value={status} onChange={(e) => setStatus(e.target.value)} options={PLACEMENT_STATUSES} />
      <TextField label="Effective date" type="date" value={date} onChange={(e) => setDate(e.target.value)} hint="Leave empty for today." />
      <AreaField label="Note" rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
