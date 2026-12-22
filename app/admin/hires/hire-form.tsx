"use client";

import { useActionState } from "react";
import { markAsHired, type HireFormState } from "@/app/admin/hires/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const PAY_PERIODS = ["hour", "day", "week", "month", "year"] as const;

export function HireForm({ applicationId, isTimesheetJob }: { applicationId: string; isTimesheetJob: boolean }) {
  const [state, formAction, pending] = useActionState<HireFormState, FormData>(markAsHired, {});
  const today = new Date().toISOString().slice(0, 10);

  if (state.ok) {
    return <p className="text-sm font-medium text-mint">Marked as hired. Placement, job order, invoice and employer notice are updated.</p>;
  }

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="application_id" value={applicationId} />
      {state.error && (
        <Alert variant="destructive" className="sm:col-span-2">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`hire_date-${applicationId}`}>Hire date</Label>
        <Input id={`hire_date-${applicationId}`} name="hire_date" type="date" defaultValue={today} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`start_date-${applicationId}`}>Start date</Label>
        <Input id={`start_date-${applicationId}`} name="start_date" type="date" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`pay_rate-${applicationId}`}>Pay rate</Label>
        <Input id={`pay_rate-${applicationId}`} name="pay_rate" inputMode="decimal" placeholder="75000" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`pay_period-${applicationId}`}>Pay period</Label>
        <select
          id={`pay_period-${applicationId}`}
          name="pay_period"
          defaultValue=""
          className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm"
        >
          <option value="">Not set</option>
          {PAY_PERIODS.map((p) => (
            <option key={p} value={p}>Per {p}</option>
          ))}
        </select>
      </div>
      {isTimesheetJob ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`bill_rate-${applicationId}`}>Bill rate (per hour)</Label>
          <Input id={`bill_rate-${applicationId}`} name="bill_rate" inputMode="decimal" placeholder="38" />
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`fee_amount-${applicationId}`}>Placement fee</Label>
          <Input id={`fee_amount-${applicationId}`} name="fee_amount" inputMode="decimal" placeholder="8000" />
        </div>
      )}
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={`note-${applicationId}`}>Note</Label>
        <Textarea id={`note-${applicationId}`} name="note" rows={2} />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending} className="h-10 rounded-full px-6">
          {pending ? "Saving…" : "Confirm hire"}
        </Button>
      </div>
    </form>
  );
}
