"use client";

import { useActionState } from "react";
import { changePlacementStatus } from "@/lib/actions/billing";
import { Button } from "@/components/ui/button";
import { PLACEMENT_STATUSES } from "@/components/space/backoffice/placement-controls";

type HireFormState = { ok?: boolean; error?: string };

async function setPlacementStatus(_prev: HireFormState, form: FormData): Promise<HireFormState> {
  const result = await changePlacementStatus(String(form.get("placement_id")), { status: String(form.get("status")) });
  return result.ok ? { ok: true } : { error: result.error };
}

export function PlacementStatusForm({ placementId, current }: { placementId: string; current: string }) {
  const [state, formAction, pending] = useActionState<HireFormState, FormData>(setPlacementStatus, {});

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="placement_id" value={placementId} />
      <select
        name="status"
        defaultValue={current}
        aria-label="Placement status"
        className="h-11 rounded-lg border border-input bg-background px-2 text-sm lg:h-8"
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
