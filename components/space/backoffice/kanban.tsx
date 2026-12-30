"use client";

import { useId, useState, type ReactNode } from "react";
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { GripVertical, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export type KanbanColumnDef = { id: string; title: string; icon: LucideIcon; iconClassName: string; droppable?: boolean };

function Column({ column, count, children }: { column: KanbanColumnDef; count: number; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id, disabled: column.droppable === false });
  return (
    <section aria-label={`${column.title}, ${count}`} className={cn("flex min-w-0 flex-col gap-2 rounded-xl bg-muted/60 p-2 transition-colors", isOver && "bg-muted ring-2 ring-mint/40")}>
      <div className="flex items-center gap-2 px-2 py-1.5">
        <column.icon className={cn("size-4", column.iconClassName)} />
        <h3 className="text-sm font-medium">{column.title}</h3>
        <Badge variant="outline" className="bg-background">
          {count}
        </Badge>
      </div>
      <div ref={setNodeRef} className="flex max-h-[70svh] min-h-24 flex-col gap-2 overflow-y-auto">
        {children}
        {count === 0 && <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">{column.droppable === false ? "Nothing here" : "Drop cards here"}</p>}
      </div>
    </section>
  );
}

function Item({ id, label, disabled, children }: { id: string; label: string; disabled: boolean; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled });
  return (
    <Card ref={setNodeRef} className={cn("relative w-full shrink-0 gap-0 p-3 pr-12 shadow-xs", isDragging && "opacity-40")}>
      {!disabled && (
        <button type="button" {...attributes} {...listeners} aria-label={`Drag ${label}`} className="absolute top-1 right-1 flex size-11 cursor-grab touch-none items-center justify-center text-muted-foreground lg:top-2 lg:right-2 lg:size-8">
          <GripVertical className="size-4" />
        </button>
      )}
      {children}
    </Card>
  );
}

/** `kanban-application-03` board for back-office pipelines. */
export function Kanban<T extends { id: string }>({
  columns,
  items,
  columnOf,
  labelOf,
  render,
  onMove,
  className,
}: {
  columns: KanbanColumnDef[];
  items: T[];
  columnOf: (item: T) => string;
  labelOf: (item: T) => string;
  render: (item: T) => ReactNode;
  onMove: (item: T, to: string) => void;
  className?: string;
}) {
  const dndId = useId();
  const [active, setActive] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const dragged = items.find((i) => i.id === active);
  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    setActive(null);
    const item = items.find((i) => i.id === a.id);
    if (item && over && columnOf(item) !== over.id) onMove(item, String(over.id));
  };
  return (
    <DndContext id={dndId} sensors={sensors} onDragStart={(e) => setActive(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
      <div className={cn("grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-4", className)}>
        {columns.map((c) => {
          const list = items.filter((i) => columnOf(i) === c.id);
          return (
            <Column key={c.id} column={c} count={list.length}>
              {list.map((i) => (
                <Item key={i.id} id={i.id} label={labelOf(i)} disabled={c.droppable === false}>
                  {render(i)}
                </Item>
              ))}
            </Column>
          );
        })}
      </div>
      <DragOverlay>{dragged && <Card className="w-72 rotate-2 cursor-grabbing gap-0 p-3 shadow-lg">{render(dragged)}</Card>}</DragOverlay>
    </DndContext>
  );
}
