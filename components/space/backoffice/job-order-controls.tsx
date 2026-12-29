"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { matchJobOrder, setJobOrderStatus } from "@/lib/actions/jobs";
import { humanize } from "@/lib/format";
import { ActionButton, FormError, SelectField, useAction } from "@/components/space/kit/actions";

const STATUSES = ["received", "sourcing", "interviewing", "filled", "closed"];

export function JobOrderControls({ id, status }: { id: string; status: string }) {
  const { pending, error, run } = useAction();
  const [next, setNext] = useState(status);
  const matchable = status === "sourcing" || status === "interviewing";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <SelectField label="Status" className="w-48" value={next} onChange={(e) => setNext(e.target.value)} options={(STATUSES.includes(status) ? STATUSES : [...STATUSES, status]).map((s) => ({ value: s, label: humanize(s) }))} />
        <ActionButton
          className="h-10"
          pending={pending}
          disabled={next === status}
          onClick={() => run(() => setJobOrderStatus(id, next), { success: (r) => `Status set to ${humanize(next)}${r.data.matches ? ` · ${r.data.matches} seekers matched` : ""}.` })}
        >
          Update status
        </ActionButton>
        <ActionButton variant="outline" className="h-10" disabled={pending || !matchable} onClick={() => run(() => matchJobOrder(id), { success: (r) => `${r.data.matches} seekers matched.` })}>
          <RefreshCw /> Re-run matching
        </ActionButton>
      </div>
      {!matchable && <p className="text-xs text-muted-foreground">Matching runs while a job order is Sourcing or Interviewing.</p>}
      <FormError message={error} />
    </div>
  );
}
