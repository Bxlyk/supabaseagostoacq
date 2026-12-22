"use client";

import { useActionState } from "react";
import { setPlacementStatus, type HireFormState } from "@/app/admin/hires/actions";
import { Button } from "@/components/ui/button";

export const PLACEMENT_STATUSES = [
  { value: "started", label: "Started" },
  { value: "did_not_start", label: "Did not start" },
  { value: "left_during_guarantee", label: "Left during guarantee" },
  { value: "converted", label: "Converted" },
  { value: "ended", label: "Ended" },
] as const;

export function PlacementStatusForm({ placementId, current }: { placementId: string; current: string }) {
  const [state, formAction, pending] = useActionState<HireFormState, FormData>(setPlacementStatus, {});

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="placement_id" value={placementId} />
      <select
        name="status"
        defaultValue={current}
        aria-label="Placement status"
        className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
      >
        {PLACEMENT_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        Update
      </Button>
      {state.error && <span className="text-xs text-destructive">{state.error}</span>}
    </form>
  );
}
