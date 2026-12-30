"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useDroppable } from "@dnd-kit/core";
import { Bell, CircleCheck, CircleDashed, CircleDot, GitPullRequest, Plus, Search, X } from "lucide-react";
import {
  addApplication,
  addApplicationFromLink,
  addReminder,
  deleteMyApplication,
  moveMyApplication,
  updateApplicationNotes,
  updateReminder,
  withdrawApplication,
} from "@/lib/actions/applications";
import type { TrackerApplication, TrackerInterview, TrackerStatus } from "@/lib/seeker/applications-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";

const COLUMNS: { id: TrackerStatus; title: string; icon: typeof CircleDashed; iconClassName: string }[] = [
  { id: "applied", title: "Applied", icon: CircleDashed, iconClassName: "text-muted-foreground" },
  { id: "reviewing", title: "Reviewing", icon: CircleDot, iconClassName: "text-chart-4" },
  { id: "interview", title: "Interview", icon: GitPullRequest, iconClassName: "text-chart-5" },
  { id: "offer", title: "Offer", icon: CircleCheck, iconClassName: "text-chart-2" },
];

const SOURCE_FILTERS = [
  { id: "agosto", label: "Agosto", dotClassName: "bg-chart-2" },
  { id: "link", label: "Link", dotClassName: "bg-chart-4" },
  { id: "manual", label: "Manual", dotClassName: "bg-chart-3" },
  { id: "external", label: "Outside", dotClassName: "bg-chart-1" },
] as const;

function statusBar(status: string): string {
  if (status === "applied") return "border-l-brand";
  if (status === "reviewing") return "border-l-chart-3";
  if (status === "interview") return "border-l-mint";
  if (status === "offer") return "border-l-ink";
  return "border-l-border";
}

function formatWhen(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function relativeApplied(value: string | null): string {
  if (!value) return "Recently";
  const days = Math.max(0, Math.round((Date.now() - Date.parse(value)) / 86_400_000));
  if (days === 0) return "Today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export function ApplicationBoard({
  applications,
  nextInterview,
}: {
  applications: TrackerApplication[];
  nextInterview: TrackerInterview | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [items, setItems] = useState(applications);
  const [synced, setSynced] = useState(applications);
  if (synced !== applications) {
    setSynced(applications);
    setItems(applications);
  }
  const [active, setActive] = useState<TrackerApplication | null>(null);
  const [query, setQuery] = useState("");
  const [sources, setSources] = useState<string[]>([]);
  const [showClosed, setShowClosed] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [detail, setDetail] = useState<TrackerApplication | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const matches = (application: TrackerApplication) => {
    const q = query.trim().toLowerCase();
    const closed = application.status === "hired" || application.status === "declined" || application.status === "withdrawn";
    if (closed && !showClosed) return false;
    if (sources.length && !sources.includes(application.source) && !(sources.includes("agosto") && application.agosto)) return false;
    if (!q) return true;
    return [application.jobTitle, application.company, application.location, application.source].filter(Boolean).some((value) => String(value).toLowerCase().includes(q));
  };

  const hasFilters = query !== "" || sources.length > 0 || showClosed;
  const counts = {
    applied: items.filter((item) => item.status === "applied").length,
    reviewing: items.filter((item) => item.status === "reviewing").length,
    interview: items.filter((item) => item.status === "interview").length,
    offer: items.filter((item) => item.status === "offer").length,
  };

  const columnItems = (status: TrackerStatus) => {
    if (status === "offer") {
      return items.filter((item) => item.status === "offer" || (showClosed && (item.status === "hired" || item.status === "declined" || item.status === "withdrawn")));
    }
    return items.filter((item) => item.status === status);
  };

  const findColumn = (id: string) => {
    if (COLUMNS.some((column) => column.id === id)) return id as TrackerStatus;
    return items.find((item) => item.id === id)?.status ?? null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActive(items.find((item) => item.id === event.active.id) ?? null);
  };

  const handleDragOver = ({ active: dragged, over }: DragOverEvent) => {
    if (!over || dragged.id === over.id) return;
    const from = findColumn(String(dragged.id));
    const to = findColumn(String(over.id));
    const moving = items.find((item) => item.id === dragged.id);
    if (!from || !to || from === to || !moving || moving.agosto) return;
    setItems((prev) => prev.map((item) => (item.id === moving.id ? { ...item, status: to } : item)));
  };

  const handleDragEnd = ({ active: dragged, over }: DragEndEvent) => {
    const moving = items.find((item) => item.id === dragged.id) ?? active;
    setActive(null);
    if (!over || !moving) return;
    if (moving.agosto) {
      toast.error("Agosto applications can only be withdrawn.");
      setItems(applications);
      return;
    }
    const to = findColumn(String(over.id));
    if (!to || to === "hired" || to === "declined" || to === "withdrawn") return;
    startTransition(async () => {
      const result = await moveMyApplication(moving.id, to);
      if (!result.ok) {
        toast.error(result.error);
        setItems(applications);
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4 lg:pr-14">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Applications</h1>
          <p className="text-muted-foreground">Apply to offer, in one place</p>
        </div>
        <Button onClick={() => setAddOpen(true)} className="h-11 gap-1.5 rounded-full">
          <Plus className="size-4" />
          Add from link
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Apply from Jobs, or add a job you found somewhere else."
          action={{ label: "Add from link", onClick: () => setAddOpen(true) }}
        />
      ) : (
      <>
      <div className="grid grid-cols-4 gap-2 md:gap-3">
        {COLUMNS.map((column) => (
          <div key={column.id} className="rounded-2xl border bg-card px-2 py-3 text-center md:px-4">
            <p className={cn("num text-2xl font-semibold", column.id === "interview" && counts.interview > 0 && "text-mint-ink")}>
              {counts[column.id as keyof typeof counts]}
            </p>
            <p className="text-[11px] text-muted-foreground md:text-xs">{column.title}</p>
          </div>
        ))}
      </div>

      {nextInterview && (
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="num text-[11px] tracking-widest text-muted-foreground uppercase">Next interview</p>
            <p className="num text-xs text-muted-foreground">{formatWhen(nextInterview.scheduledAt)}</p>
          </div>
          <h2 className="mt-2 text-xl font-semibold">Interview · {nextInterview.jobTitle}</h2>
          <p className="text-sm text-muted-foreground">{nextInterview.company}</p>
          <div className="mt-4 flex gap-2">
            <Button nativeButton={false} render={<Link href={`/app/practice?job=app:${nextInterview.applicationId}`} />} className="rounded-full">
              Practice
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => {
                const start = new Date(nextInterview.scheduledAt);
                const end = new Date(start.getTime() + nextInterview.durationMinutes * 60_000);
                const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
                const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nDTSTART:${stamp(start)}\nDTEND:${stamp(end)}\nSUMMARY:${nextInterview.jobTitle} interview\nEND:VEVENT\nEND:VCALENDAR`;
                const blob = new Blob([ics], { type: "text/calendar" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "interview.ics";
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              Add to calendar
            </Button>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-60">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search jobs, companies..." aria-label="Search applications" className="pl-9" />
        </div>

        <ToggleGroup multiple variant="outline" size="sm" value={sources} onValueChange={(values) => setSources(values as string[])} aria-label="Filter by source" className="flex-wrap">
          {SOURCE_FILTERS.map((source) => (
            <ToggleGroupItem key={source.id} value={source.id} className="gap-1.5 text-xs hover:cursor-pointer">
              <span className={cn("size-1.5 rounded-full", source.dotClassName)} />
              {source.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <ToggleGroup multiple value={showClosed ? ["closed"] : []} onValueChange={(values) => setShowClosed((values as string[]).includes("closed"))} aria-label="Show closed applications">
          <ToggleGroupItem value="closed" className="text-xs hover:cursor-pointer">
            Closed
          </ToggleGroupItem>
        </ToggleGroup>

        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              setSources([]);
              setShowClosed(false);
            }}
            className="hover:cursor-pointer gap-1"
          >
            <X className="size-3.5" />
            Clear
          </Button>
        )}
        {hasFilters && (
          <Badge variant="secondary" className="ml-auto">
            {items.filter(matches).length} of {items.length} applications
          </Badge>
        )}
      </div>

      <DndContext
        id="seeker-application-tracker"
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActive(null);
          setItems(applications);
        }}
      >
        <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 xl:grid-cols-4">
          {COLUMNS.map((column) => (
            <TrackerColumn
              key={column.id}
              column={column}
              applications={columnItems(column.id)}
              visible={columnItems(column.id).filter(matches)}
              onOpen={setDetail}
            />
          ))}
        </div>
        <DragOverlay>
          {active && (
            <Card className="w-72 rotate-2 cursor-grabbing gap-0 p-3 shadow-lg">
              <ApplicationCardContent application={active} />
            </Card>
          )}
        </DragOverlay>
      </DndContext>
      </>
      )}

      <AddApplicationDialog open={addOpen} onOpenChange={setAddOpen} pending={pending} startTransition={startTransition} onDone={() => router.refresh()} />

      <ApplicationDetailDialog
        application={detail}
        pending={pending}
        onOpenChange={(open) => !open && setDetail(null)}
        onChanged={() => {
          setDetail(null);
          router.refresh();
        }}
        startTransition={startTransition}
      />
    </div>
  );
}

function TrackerColumn({
  column,
  applications,
  visible,
  onOpen,
}: {
  column: (typeof COLUMNS)[number];
  applications: TrackerApplication[];
  visible: TrackerApplication[];
  onOpen: (application: TrackerApplication) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const Icon = column.icon;
  const reminders = applications.filter((item) => item.reminder).length;

  return (
    <section aria-label={`${column.title}, ${applications.length} applications`} className={cn("bg-muted/60 flex w-[78vw] shrink-0 snap-start flex-col gap-2 rounded-2xl p-2 transition-colors md:w-auto md:min-w-0", isOver && "bg-muted")}>
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Icon className={cn("size-4", column.iconClassName)} />
        <h3 className="text-sm font-medium">{column.title}</h3>
        <Badge variant="outline" className="bg-background">
          {applications.length}
        </Badge>
        {reminders > 0 && (
          <Badge variant="outline" className="ml-auto gap-1 border-destructive/30 bg-destructive/10 text-destructive" title={`${reminders} follow-ups`}>
            <Bell className="size-3" />
            {reminders}
          </Badge>
        )}
      </div>
      <div ref={setNodeRef} className="flex min-h-24 flex-col gap-2">
        <SortableContext items={visible.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          {visible.map((application) => (
            <ApplicationCard key={application.id} application={application} onOpen={onOpen} />
          ))}
        </SortableContext>
        {visible.length === 0 && (
          <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-6 text-center text-xs">
            {applications.length === 0 ? "Drop applications here" : "No applications match the filters"}
          </p>
        )}
      </div>
    </section>
  );
}

function ApplicationCard({ application, onOpen }: { application: TrackerApplication; onOpen: (application: TrackerApplication) => void }) {
  if (application.agosto) {
    return (
      <Card
        role="button"
        tabIndex={0}
        aria-label={`${application.jobTitle} at ${application.company}`}
        className={cn("w-full cursor-pointer gap-0 border-l-4 p-3 shadow-xs", statusBar(application.status), application.reminder && "border-l-destructive")}
        onClick={() => onOpen(application)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen(application);
          }
        }}
      >
        <ApplicationCardContent application={application} />
      </Card>
    );
  }
  return <SortableApplicationCard application={application} onOpen={onOpen} />;
}

function SortableApplicationCard({ application, onOpen }: { application: TrackerApplication; onOpen: (application: TrackerApplication) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: application.id });

  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={`${application.jobTitle} at ${application.company}`}
      className={cn("w-full cursor-grab gap-0 border-l-4 p-3 shadow-xs active:cursor-grabbing", statusBar(application.status), application.reminder && "border-l-destructive", isDragging && "opacity-40")}
      onClick={() => onOpen(application)}
    >
      <ApplicationCardContent application={application} />
    </Card>
  );
}

function ApplicationCardContent({ application }: { application: TrackerApplication }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground font-mono text-xs">{application.agosto ? "Agosto" : application.source}</span>
        <Badge
          variant="outline"
          className={cn(
            "gap-1.5",
            application.agosto ? "border-chart-2/30 bg-chart-2/10 text-chart-2" : "border-chart-4/30 bg-chart-4/10 text-chart-4",
          )}
        >
          <span className={cn("size-1.5 rounded-full", application.agosto ? "bg-chart-2" : "bg-chart-4")} />
          {application.status}
        </Badge>
      </div>
      <p className="text-sm leading-snug font-medium">{application.jobTitle}</p>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="secondary" className="font-normal">
          {application.company}
        </Badge>
        {application.location && (
          <Badge variant="outline" className="font-normal">
            {application.location}
          </Badge>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t pt-2.5">
        <div className="text-muted-foreground flex items-center gap-3 text-xs">
          {application.reminder ? (
            <span className="flex items-center gap-1 font-medium text-destructive" title={application.reminder.note ?? "Follow up"}>
              <Bell className="size-3.5" />
              Follow up
            </span>
          ) : (
            <span>No reminder</span>
          )}
          <span>{relativeApplied(application.appliedAt)}</span>
        </div>
      </div>
    </div>
  );
}

function AddApplicationDialog({
  open,
  onOpenChange,
  pending,
  startTransition,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  startTransition: (work: () => void) => void;
  onDone: () => void;
}) {
  const [link, setLink] = useState("");
  const [needsDetails, setNeedsDetails] = useState(false);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      if (!needsDetails) {
        const result = await addApplicationFromLink(link);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        if ("needsDetails" in result.data) {
          setNeedsDetails(true);
          return;
        }
        toast.success("Added to your tracker.");
        onOpenChange(false);
        setLink("");
        onDone();
        return;
      }
      const result = await addApplication({ jobTitle: title, company, url: link, location, notes });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Added to your tracker.");
      onOpenChange(false);
      setNeedsDetails(false);
      setTitle("");
      setCompany("");
      setLocation("");
      setNotes("");
      setLink("");
      onDone();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Add from link</DialogTitle>
            <DialogDescription>Paste a job link. If we cannot read the posting, add the title and company.</DialogDescription>
          </DialogHeader>
          <Field className="gap-1.5">
            <FieldLabel htmlFor="job-link">Job link</FieldLabel>
            <Input id="job-link" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" autoFocus />
          </Field>
          {needsDetails && (
            <div className="grid grid-cols-2 gap-3">
              <Field className="gap-1.5">
                <FieldLabel htmlFor="job-title">Title</FieldLabel>
                <Input id="job-title" value={title} onChange={(event) => setTitle(event.target.value)} />
              </Field>
              <Field className="gap-1.5">
                <FieldLabel htmlFor="job-company">Company</FieldLabel>
                <Input id="job-company" value={company} onChange={(event) => setCompany(event.target.value)} />
              </Field>
              <Field className="col-span-2 gap-1.5">
                <FieldLabel htmlFor="job-location">Location</FieldLabel>
                <Input id="job-location" value={location} onChange={(event) => setLocation(event.target.value)} />
              </Field>
              <Field className="col-span-2 gap-1.5">
                <FieldLabel htmlFor="job-notes">Notes</FieldLabel>
                <Textarea id="job-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="hover:cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !link.trim() || (needsDetails && (!title.trim() || !company.trim()))} className="hover:cursor-pointer">
              Add job
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ApplicationDetailDialog({
  application,
  pending,
  onOpenChange,
  onChanged,
  startTransition,
}: {
  application: TrackerApplication | null;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
  startTransition: (work: () => void) => void;
}) {
  const [notes, setNotes] = useState(application?.notes ?? "");
  const [remindAt, setRemindAt] = useState("");
  const [remindNote, setRemindNote] = useState("");
  const key = application?.id ?? "none";
  const [synced, setSynced] = useState(key);
  if (synced !== key) {
    setSynced(key);
    setNotes(application?.notes ?? "");
    setRemindAt("");
    setRemindNote("");
  }

  if (!application) return null;

  return (
    <Dialog open={Boolean(application)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{application.jobTitle}</DialogTitle>
          <DialogDescription>
            {application.company}
            {application.agosto ? " · Agosto updates this stage" : " · Drag to move this outside application"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="app-notes">Notes</Label>
          <Textarea id="app-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="remind-at">Follow-up reminder</Label>
          <Input id="remind-at" type="datetime-local" value={remindAt} onChange={(event) => setRemindAt(event.target.value)} />
          <Input id="remind-note" aria-label="Reminder note" value={remindNote} onChange={(event) => setRemindNote(event.target.value)} placeholder="Reminder note" />
        </div>
        {application.reminder && (
          <p className="text-sm text-muted-foreground">
            Next reminder {formatWhen(application.reminder.remindAt)}
            {application.reminder.note ? ` · ${application.reminder.note}` : ""}
          </p>
        )}
        <div className="flex flex-wrap gap-3 text-sm font-medium text-brand">
          <Link href={`/app/applications/${application.id}`}>History and reminders</Link>
          <Link href={`/app/cover-letters?job=app:${application.id}`}>Cover letter</Link>
          <Link href={`/app/practice?job=app:${application.id}`}>Practice interview</Link>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className="hover:cursor-pointer"
            onClick={() =>
              startTransition(async () => {
                const result = await updateApplicationNotes(application.id, notes);
                if (!result.ok) toast.error(result.error);
                else {
                  toast.success("Notes saved.");
                  onChanged();
                }
              })
            }
          >
            Save notes
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending || !remindAt}
            className="hover:cursor-pointer"
            onClick={() =>
              startTransition(async () => {
                const result = await addReminder(application.id, new Date(remindAt).toISOString(), remindNote);
                if (!result.ok) toast.error(result.error);
                else {
                  toast.success("Reminder added.");
                  onChanged();
                }
              })
            }
          >
            Add reminder
          </Button>
          {application.reminder && (
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              className="hover:cursor-pointer"
              onClick={() =>
                startTransition(async () => {
                  const result = await updateReminder(application.reminder!.id, { status: "done" });
                  if (!result.ok) toast.error(result.error);
                  else onChanged();
                })
              }
            >
              Mark reminder done
            </Button>
          )}
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            className="hover:cursor-pointer"
            onClick={() =>
              startTransition(async () => {
                const result = application.agosto ? await withdrawApplication(application.id) : await deleteMyApplication(application.id);
                if (!result.ok) toast.error(result.error);
                else {
                  toast.success(application.agosto ? "Application withdrawn." : "Application removed.");
                  onChanged();
                }
              })
            }
          >
            {application.agosto ? "Withdraw" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
