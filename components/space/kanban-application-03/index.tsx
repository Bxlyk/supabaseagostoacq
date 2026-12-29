"use client";

import { useState } from "react";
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
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Plus, Search, SquareKanban, X } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { BugCardContent } from "@/components/shadcn-space/blocks/kanban-application-03/bug-card";
import KanbanColumn from "@/components/shadcn-space/blocks/kanban-application-03/kanban-column";
import ReportBugDialog from "@/components/shadcn-space/blocks/kanban-application-03/report-bug-dialog";
import {
  PEOPLE,
  SEVERITIES,
  initialColumns,
} from "@/components/shadcn-space/blocks/kanban-application-03/data";
import type {
  Bug,
  Column,
  NewBugValues,
  Severity,
} from "@/components/shadcn-space/blocks/kanban-application-03/types";

const BugTrackerBoard = () => {
  const [columns, setColumns] = useState<Column[]>(initialColumns);
  const [activeBug, setActiveBug] = useState<Bug | null>(null);
  const [query, setQuery] = useState("");
  const [severities, setSeverities] = useState<Severity[]>([]);
  const [assignees, setAssignees] = useState<string[]>([]);
  const [reportOpen, setReportOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const matches = (bug: Bug) => {
    const q = query.trim().toLowerCase();
    return (
      (severities.length === 0 || severities.includes(bug.severity)) &&
      (assignees.length === 0 || assignees.includes(bug.assignee.id)) &&
      (q === "" ||
        bug.title.toLowerCase().includes(q) ||
        bug.key.toLowerCase().includes(q) ||
        bug.area.toLowerCase().includes(q))
    );
  };

  const hasFilters =
    query !== "" || severities.length > 0 || assignees.length > 0;
  const allBugs = columns.flatMap((c) => c.bugs);
  const openBugs = columns
    .filter((c) => c.id !== "fixed")
    .flatMap((c) => c.bugs);
  const openCritical = openBugs.filter((b) => b.severity === "critical").length;

  // ---------- drag and drop ----------
  const findColumn = (id: string) =>
    columns.find((col) => col.id === id) ??
    columns.find((col) => col.bugs.some((b) => b.id === id)) ??
    null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveBug(allBugs.find((b) => b.id === event.active.id) ?? null);
  };

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || active.id === over.id) return;
    const from = findColumn(String(active.id));
    const to = findColumn(String(over.id));
    if (!from || !to || from.id === to.id) return;

    setColumns((prev) => {
      const moving = from.bugs.find((b) => b.id === active.id);
      if (!moving) return prev;
      const overIndex = to.bugs.findIndex((b) => b.id === over.id);
      return prev.map((col) => {
        if (col.id === from.id)
          return { ...col, bugs: col.bugs.filter((b) => b.id !== active.id) };
        if (col.id === to.id) {
          const bugs = [...col.bugs];
          bugs.splice(overIndex >= 0 ? overIndex : bugs.length, 0, moving);
          return { ...col, bugs };
        }
        return col;
      });
    });
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveBug(null);
    if (!over) return;
    const from = findColumn(String(active.id));
    const to = findColumn(String(over.id));
    if (!from || !to || from.id !== to.id) return;
    const oldIndex = from.bugs.findIndex((b) => b.id === active.id);
    const newIndex = from.bugs.findIndex((b) => b.id === over.id);
    if (newIndex === -1 || oldIndex === newIndex) return;
    setColumns((prev) =>
      prev.map((col) =>
        col.id === from.id
          ? { ...col, bugs: arrayMove(col.bugs, oldIndex, newIndex) }
          : col,
      ),
    );
  };

  const reportBug = (values: NewBugValues) => {
    const nextNumber =
      Math.max(...allBugs.map((b) => Number(b.key.split("-")[1]))) + 1;
    const bug: Bug = {
      id: `b-${Date.now()}`,
      key: `BUG-${nextNumber}`,
      title: values.title,
      severity: values.severity,
      area: values.area,
      environment: values.environment,
      assignee: PEOPLE.find((p) => p.id === values.assigneeId) ?? PEOPLE[0],
      comments: 0,
      reported: "Just now",
    };
    setColumns((prev) =>
      prev.map((col) =>
        col.id === "triage" ? { ...col, bugs: [bug, ...col.bugs] } : col,
      ),
    );
    setReportOpen(false);
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-8 md:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold">
            <span className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg">
              <SquareKanban className="size-4" />
            </span>
            Bug Tracker
          </h2>
          <p className="text-muted-foreground text-sm">
            {openBugs.length} open bugs
            {openCritical > 0 && (
              <>
                {" · "}
                <span className="text-destructive font-medium">
                  {openCritical} critical
                </span>
              </>
            )}
          </p>
        </div>
        <Button
          onClick={() => setReportOpen(true)}
          className="hover:cursor-pointer gap-1.5"
        >
          <Plus className="size-4" />
          Report bug
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-60">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bugs, IDs, areas..."
            aria-label="Search bugs"
            className="pl-9"
          />
        </div>

        <ToggleGroup
          multiple
          variant="outline"
          size="sm"
          value={severities}
          onValueChange={(values) => setSeverities(values as Severity[])}
          aria-label="Filter by severity"
          className="flex-wrap"
        >
          {SEVERITIES.map((s) => (
            <ToggleGroupItem
              key={s.id}
              value={s.id}
              className="gap-1.5 text-xs hover:cursor-pointer"
            >
              <span className={cn("size-1.5 rounded-full", s.dotClassName)} />
              {s.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <ToggleGroup
          multiple
          value={assignees}
          onValueChange={(values) => setAssignees(values as string[])}
          aria-label="Filter by assignee"
          className="gap-1"
        >
          {PEOPLE.map((person) => (
            <ToggleGroupItem
              key={person.id}
              value={person.id}
              aria-label={`Show bugs assigned to ${person.name}`}
              title={person.name}
              className={cn(
                "size-auto rounded-full p-0.5 hover:cursor-pointer",
                assignees.length > 0 &&
                  !assignees.includes(person.id) &&
                  "opacity-50",
              )}
            >
              <Avatar className="size-7">
                <AvatarImage src={person.image} alt="" />
                <AvatarFallback className="text-[10px]">
                  {person.initials}
                </AvatarFallback>
              </Avatar>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              setSeverities([]);
              setAssignees([]);
            }}
            className="hover:cursor-pointer gap-1"
          >
            <X className="size-3.5" />
            Clear
          </Button>
        )}
        {hasFilters && (
          <Badge variant="secondary" className="ml-auto">
            {allBugs.filter(matches).length} of {allBugs.length} bugs
          </Badge>
        )}
      </div>

      {/* Board */}
      <div>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveBug(null)}
        >
          {/* All 4 columns fit on desktop; 2 per row on tablet, stacked on mobile. No horizontal scroll. */}
          <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
            {columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                visibleBugs={column.bugs.filter(matches)}
              />
            ))}
          </div>
          <DragOverlay>
            {activeBug && (
              <Card className="w-72 rotate-2 cursor-grabbing gap-0 p-3 shadow-lg">
                <BugCardContent bug={activeBug} />
              </Card>
            )}
          </DragOverlay>
        </DndContext>
      </div>

      <ReportBugDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        onSubmit={reportBug}
      />
    </div>
  );
};

export default BugTrackerBoard;
