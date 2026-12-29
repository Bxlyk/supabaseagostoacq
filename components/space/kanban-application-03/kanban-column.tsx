"use client";

import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Flame } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import BugCard from "@/components/shadcn-space/blocks/kanban-application-03/bug-card";
import type {
  Bug,
  Column,
} from "@/components/shadcn-space/blocks/kanban-application-03/types";

type Props = {
  column: Column;
  visibleBugs: Bug[];
};

const KanbanColumn = ({ column, visibleBugs }: Props) => {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const critical = column.bugs.filter(
    (bug) => bug.severity === "critical",
  ).length;
  const Icon = column.icon;

  return (
    <section
      aria-label={`${column.title}, ${column.bugs.length} bugs`}
      className={cn(
        "bg-muted/60 flex min-w-0 flex-col gap-2 rounded-xl p-2 transition-colors",
        isOver && "bg-muted",
      )}
    >
      <div className="flex items-center gap-2 px-2 py-1.5">
        <Icon className={cn("size-4", column.iconClassName)} />
        <h3 className="text-sm font-medium">{column.title}</h3>
        <Badge variant="outline" className="bg-background">
          {column.bugs.length}
        </Badge>
        {critical > 0 && (
          <Badge
            variant="outline"
            className="ml-auto gap-1 border-destructive/30 bg-destructive/10 text-destructive"
            title={`${critical} critical`}
          >
            <Flame className="size-3" />
            {critical}
          </Badge>
        )}
      </div>

      <div ref={setNodeRef} className="flex min-h-24 flex-col gap-2">
        <SortableContext
          items={visibleBugs.map((bug) => bug.id)}
          strategy={verticalListSortingStrategy}
        >
          {visibleBugs.map((bug) => (
            <BugCard key={bug.id} bug={bug} />
          ))}
        </SortableContext>
        {visibleBugs.length === 0 && (
          <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-6 text-center text-xs">
            {column.bugs.length === 0
              ? "Drop bugs here"
              : "No bugs match the filters"}
          </p>
        )}
      </div>
    </section>
  );
};

export default KanbanColumn;
