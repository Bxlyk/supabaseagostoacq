"use client";

import { useState } from "react";
import {
  BarChart3,
  CircleCheck,
  FileText,
  Loader2,
  Plug,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";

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
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const PROJECT_NAME = "acme-analytics";

const IMPACT = [
  { label: "Dashboards", count: 12, icon: BarChart3 },
  { label: "Reports", count: 48, icon: FileText },
  { label: "Integrations", count: 3, icon: Plug },
  { label: "Members lose access", count: 8, icon: Users },
];

type Status = "idle" | "deleting" | "deleted";

const DeleteConfirmationDialog = () => {
  const [open, setOpen] = useState(true);
  const [confirmText, setConfirmText] = useState("");
  const [status, setStatus] = useState<Status>("idle");

  const nameMatches = confirmText === PROJECT_NAME;
  const canDelete = nameMatches && status === "idle";

  const handleOpenChange = (next: boolean) => {
    if (status === "deleting") return;
    setOpen(next);
    if (!next) {
      setConfirmText("");
      setStatus("idle");
    }
  };

  const handleDelete = () => {
    if (!canDelete) return;
    setStatus("deleting");
    setTimeout(() => setStatus("deleted"), 1500);
  };

  return (
    <section className="bg-background flex min-h-svh items-center justify-center px-4">
      <div>
        <AlertDialog open={open} onOpenChange={handleOpenChange}>
          <AlertDialogTrigger
            render={
              <Button
                variant="outline"
                className="hover:cursor-pointer font-semibold"
              />
            }
          >
            Open delete confirmation
          </AlertDialogTrigger>

          <AlertDialogContent className="sm:max-w-md">
            {status === "deleted" ? (
              <>
                <AlertDialogHeader>
                  <AlertDialogMedia className="bg-chart-2/10 text-chart-2">
                    <CircleCheck />
                  </AlertDialogMedia>
                  <AlertDialogTitle>Project Deleted</AlertDialogTitle>
                  <AlertDialogDescription>
                    <span className="text-foreground font-medium">
                      {PROJECT_NAME}
                    </span>{" "}
                    and all of its data have been permanently removed.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="hover:cursor-pointer">
                    Close
                  </AlertDialogCancel>
                </AlertDialogFooter>
              </>
            ) : (
              <>
                <AlertDialogHeader>
                  <AlertDialogMedia className="bg-destructive/10 text-destructive">
                    <TriangleAlert />
                  </AlertDialogMedia>
                  <AlertDialogTitle>Delete This Project?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete{" "}
                    <span className="text-foreground font-medium">
                      {PROJECT_NAME}
                    </span>
                    . This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>

                <div className="flex flex-col gap-4">
                  <div className="rounded-lg border">
                    <p className="text-muted-foreground border-b px-3 py-2 text-xs font-medium">
                      The following will be deleted
                    </p>
                    <ul className="divide-y">
                      {IMPACT.map((item) => (
                        <li
                          key={item.label}
                          className="flex items-center gap-3 px-3 py-2 text-sm"
                        >
                          <item.icon className="text-muted-foreground size-4" />
                          <span className="flex-1">{item.label}</span>
                          <span className="font-medium tabular-nums">
                            {item.count}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Field className="gap-1.5">
                    <FieldLabel
                      htmlFor="delete-confirm"
                      className="font-normal"
                    >
                      Type{" "}
                      <span className="bg-muted rounded px-1 py-0.5 font-mono text-xs font-semibold">
                        {PROJECT_NAME}
                      </span>{" "}
                      to confirm
                    </FieldLabel>
                    <Input
                      id="delete-confirm"
                      value={confirmText}
                      onChange={(event) => setConfirmText(event.target.value)}
                      placeholder={PROJECT_NAME}
                      autoComplete="off"
                      spellCheck={false}
                      disabled={status === "deleting"}
                      aria-invalid={confirmText.length > 0 && !nameMatches}
                      aria-describedby="delete-confirm-hint"
                    />
                    <p
                      id="delete-confirm-hint"
                      aria-live="polite"
                      className={cn(
                        "flex items-center gap-1.5 text-xs",
                        nameMatches
                          ? "text-chart-2"
                          : confirmText.length > 0
                            ? "text-destructive"
                            : "text-muted-foreground",
                      )}
                    >
                      {nameMatches ? (
                        <>
                          <CircleCheck className="size-3.5" />
                          Name matches. You can now delete the project.
                        </>
                      ) : confirmText.length > 0 ? (
                        <>
                          <TriangleAlert className="size-3.5" />
                          Name doesn&apos;t match. Type it exactly as shown.
                        </>
                      ) : (
                        "The delete button unlocks once the name matches."
                      )}
                    </p>
                  </Field>
                </div>

                <AlertDialogFooter>
                  <AlertDialogCancel
                    className="hover:cursor-pointer"
                    disabled={status === "deleting"}
                  >
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    className="hover:cursor-pointer gap-2"
                    disabled={!canDelete}
                    onClick={handleDelete}
                  >
                    {status === "deleting" ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <Trash2 className="size-4" />
                        Delete project
                      </>
                    )}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </>
            )}
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </section>
  );
};

export default DeleteConfirmationDialog;
