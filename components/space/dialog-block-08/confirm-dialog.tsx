"use client";

import { useState, type ReactElement, type ReactNode } from "react";
import { Loader2, Trash2, TriangleAlert } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** Space `dialog-block-08` delete confirmation, wired to a server action. */
export function ConfirmDialog({
  title,
  name,
  description = "This action cannot be undone.",
  confirmLabel = "Delete",
  impact,
  trigger,
  triggerLabel = "Delete",
  onConfirm,
  children,
  cancelLabel = "Cancel",
}: {
  title: string;
  name: string;
  description?: string;
  confirmLabel?: string;
  impact?: { label: string; count: number }[];
  trigger?: ReactElement;
  triggerLabel?: string;
  onConfirm: () => Promise<boolean>;
  children?: ReactNode;
  cancelLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      if (await onConfirm()) setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      {trigger ? (
        <AlertDialogTrigger render={trigger} />
      ) : (
        <AlertDialogTrigger render={<Button type="button" variant="ghost" className="cursor-pointer rounded-full text-destructive" />}>
          <Trash2 />
          {triggerLabel}
        </AlertDialogTrigger>
      )}
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-foreground">{name}</span>. {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {impact && impact.length > 0 && (
          <div className="rounded-lg border">
            <p className="border-b px-3 py-2 text-xs font-medium text-muted-foreground">The following will be removed</p>
            <ul className="divide-y">
              {impact.map((item) => (
                <li key={item.label} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="flex-1">{item.label}</span>
                  <span className="font-medium tabular-nums">{item.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel className="hover:cursor-pointer" disabled={busy}>
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" className="gap-2 hover:cursor-pointer" disabled={busy} onClick={confirm}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
