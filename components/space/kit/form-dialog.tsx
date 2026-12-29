"use client";

import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ActionButton, FormError } from "@/components/space/kit/actions";

export function FormDialog({
  title,
  description,
  onClose,
  onSubmit,
  submitLabel,
  pending,
  error,
  disabled,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  onSubmit?: () => void;
  submitLabel?: string;
  pending?: boolean;
  error?: string | null;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {onSubmit ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!pending && !disabled) onSubmit();
            }}
          >
            {children}
            <FormError message={error ?? null} />
            <DialogFooter>
              <ActionButton variant="outline" onClick={onClose} disabled={pending}>
                Cancel
              </ActionButton>
              <ActionButton type="submit" pending={pending} disabled={disabled}>
                {submitLabel ?? "Save"}
              </ActionButton>
            </DialogFooter>
          </form>
        ) : (
          <div className="flex flex-col gap-4">{children}</div>
        )}
      </DialogContent>
    </Dialog>
  );
}
