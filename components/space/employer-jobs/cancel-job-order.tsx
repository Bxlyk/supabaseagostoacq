"use client";

import { useState } from "react";
import { XCircle } from "lucide-react";
import { cancelJobOrder } from "@/lib/actions/employer";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { AreaField, useAction } from "@/components/space/kit/actions";

export function CancelJobOrder({ id, title }: { id: string; title: string }) {
  const { call } = useAction();
  const [reason, setReason] = useState("");
  return (
    <ConfirmDialog
      title="Cancel this job order?"
      name={title}
      description="Bria will stop sourcing candidates for it."
      confirmLabel="Cancel job order"
      cancelLabel="Keep it"
      trigger={
        <Button type="button" variant="outline" className="cursor-pointer rounded-full px-4 text-destructive">
          <XCircle /> Cancel order
        </Button>
      }
      onConfirm={async () => Boolean(await call(() => cancelJobOrder(id, reason), "Job order cancelled."))}
    >
      <AreaField label="Reason (optional)" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
    </ConfirmDialog>
  );
}
