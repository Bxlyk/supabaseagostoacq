"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AREAS,
  PEOPLE,
  SEVERITIES,
} from "@/components/shadcn-space/blocks/kanban-application-03/data";
import type {
  NewBugValues,
  Severity,
} from "@/components/shadcn-space/blocks/kanban-application-03/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: NewBugValues) => void;
};

const EMPTY: NewBugValues = {
  title: "",
  severity: "medium",
  area: AREAS[0],
  environment: "Production",
  assigneeId: PEOPLE[0].id,
};

const ReportBugDialog = ({ open, onOpenChange, onSubmit }: Props) => {
  const [values, setValues] = useState<NewBugValues>(EMPTY);
  const set = <K extends keyof NewBugValues>(key: K, value: NewBugValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!values.title.trim()) return;
    onSubmit({ ...values, title: values.title.trim() });
    setValues(EMPTY);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Report a Bug</DialogTitle>
            <DialogDescription>
              New bugs land in Triage for the team to review.
            </DialogDescription>
          </DialogHeader>

          <Field className="gap-1.5">
            <FieldLabel htmlFor="bug-title">Title</FieldLabel>
            <Input
              id="bug-title"
              value={values.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="What went wrong?"
              autoFocus
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field className="gap-1.5">
              <FieldLabel htmlFor="bug-severity">Severity</FieldLabel>
              <Select
                value={values.severity}
                onValueChange={(v) => v && set("severity", v as Severity)}
              >
                <SelectTrigger
                  id="bug-severity"
                  className="w-full hover:cursor-pointer"
                >
                  <SelectValue>
                    {(v: Severity) =>
                      SEVERITIES.find((s) => s.id === v)?.label ?? v
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SEVERITIES.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="bug-area">Area</FieldLabel>
              <Select
                value={values.area}
                onValueChange={(v) => v && set("area", v)}
              >
                <SelectTrigger
                  id="bug-area"
                  className="w-full hover:cursor-pointer"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AREAS.map((area) => (
                    <SelectItem key={area} value={area}>
                      {area}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="bug-env">Environment</FieldLabel>
              <Select
                value={values.environment}
                onValueChange={(v) =>
                  v && set("environment", v as NewBugValues["environment"])
                }
              >
                <SelectTrigger
                  id="bug-env"
                  className="w-full hover:cursor-pointer"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Production">Production</SelectItem>
                  <SelectItem value="Staging">Staging</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="bug-assignee">Assignee</FieldLabel>
              <Select
                value={values.assigneeId}
                onValueChange={(v) => v && set("assigneeId", v)}
              >
                <SelectTrigger
                  id="bug-assignee"
                  className="w-full hover:cursor-pointer"
                >
                  <SelectValue>
                    {(v: string) => PEOPLE.find((p) => p.id === v)?.name ?? v}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {PEOPLE.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="hover:cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!values.title.trim()}
              className="hover:cursor-pointer"
            >
              Report bug
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReportBugDialog;
