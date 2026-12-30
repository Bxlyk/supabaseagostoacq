"use client";

import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { columnOrderingFeature, columnSizingFeature, columnVisibilityFeature, createColumnHelper, tableFeatures, useTable, type Cell, type Header } from "@tanstack/react-table";
import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, horizontalListSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const features = tableFeatures({ columnVisibilityFeature, columnSizingFeature, columnOrderingFeature });
type Features = typeof features;

export type DataColumn<T> = { id: string; header: string; cell: (row: T) => ReactNode };

function DraggableHeader<T extends { id: string }>({ header, label }: { header: Header<Features, T, unknown>; label: string }) {
  const isAction = header.id === "action";
  const { attributes, isDragging, listeners, setNodeRef, transform } = useSortable({ id: header.id, disabled: isAction });
  const style: CSSProperties = {
    opacity: isDragging ? 0.8 : 1,
    position: "relative",
    transform: CSS.Translate.toString(transform),
    transition: "width transform 0.2s ease-in-out",
    whiteSpace: "nowrap",
    zIndex: isDragging ? 1 : 0,
  };
  return (
    <TableHead ref={setNodeRef} style={style} className="p-3 whitespace-nowrap first:ps-6 last:pe-6 max-lg:whitespace-normal">
      <div className="flex w-fit items-center gap-2">
        <span>{label}</span>
        {!isAction && (
          <button type="button" {...attributes} {...listeners} aria-label={`Move ${label} column`} className="flex size-8 cursor-grab touch-none items-center justify-center max-lg:size-11">
            <GripVertical className="text-muted-foreground" size={16} />
          </button>
        )}
      </div>
    </TableHead>
  );
}

function DragAlongCell<T extends { id: string }>({ cell, children }: { cell: Cell<Features, T, unknown>; children: ReactNode }) {
  const { isDragging, setNodeRef, transform } = useSortable({ id: cell.column.id, disabled: cell.column.id === "action" });
  const style: CSSProperties = {
    opacity: isDragging ? 0.8 : 1,
    position: "relative",
    transform: CSS.Translate.toString(transform),
    transition: "width transform 0.2s ease-in-out",
    zIndex: isDragging ? 1 : 0,
  };
  return (
    <TableCell style={style} ref={setNodeRef} className="p-3 whitespace-nowrap first:ps-6 last:pe-6 max-lg:whitespace-normal">
      {children}
    </TableCell>
  );
}

/** Favorite Space `datatable-10`: columns reorder by drag and the order is remembered. */
export function DataTable<T extends { id: string }>({
  id,
  title,
  description,
  columns,
  rows,
  toolbar,
  action,
  empty = "Nothing to show.",
  pageSize = 25,
}: {
  id: string;
  title: string;
  description?: string;
  columns: DataColumn<T>[];
  rows: T[];
  toolbar?: ReactNode;
  action?: ReactNode;
  empty?: string;
  pageSize?: number;
}) {
  const dndId = useId();
  const storageKey = `acq-columns-${id}`;
  const ids = columns.map((c) => c.id);
  const idKey = ids.join(",");
  const [order, setOrder] = useState<string[]>(ids);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const base = idKey.split(",");
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as string[];
      const kept = saved.filter((c) => base.includes(c));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore the saved column order after hydration
      if (kept.length) setOrder([...kept, ...base.filter((c) => !kept.includes(c))]);
    } catch {
      /* ignore unreadable storage */
    }
  }, [storageKey, idKey]);

  const defs = useMemo(() => {
    const helper = createColumnHelper<Features, T>();
    return helper.columns(idKey.split(",").map((cid) => helper.display({ id: cid })));
  }, [idKey]);
  const byId = new Map(columns.map((c) => [c.id, c]));

  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages - 1);
  const data = useMemo(() => rows.slice(current * pageSize, (current + 1) * pageSize), [rows, current, pageSize]);
  const columnOrder = order.length === ids.length && ids.every((c) => order.includes(c)) ? order : ids;

  const table = useTable({ features, data, columns: defs, state: { columnOrder }, getRowId: (row: T) => row.id });
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 4 } }), useSensor(TouchSensor, {}), useSensor(KeyboardSensor, {}));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(columnOrder, columnOrder.indexOf(String(active.id)), columnOrder.indexOf(String(over.id)));
    setOrder(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };

  return (
    <Card className="w-full min-w-0 gap-3 overflow-x-auto overflow-y-visible rounded-3xl border-0 pt-4 pb-0 lg:gap-4 lg:overflow-y-hidden lg:pt-6">
      <CardHeader className="px-6 max-sm:grid-cols-1!">
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription className="max-lg:hidden">{description}</CardDescription>}
        {action && <CardAction className="max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-auto max-sm:justify-self-start">{action}</CardAction>}
      </CardHeader>
      {toolbar && <div className="flex flex-wrap items-start gap-3 px-6">{toolbar}</div>}
      <div className="flex flex-col gap-3 px-4 pb-4 lg:hidden">
        {data.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p>}
        {data.map((row) => {
          const actionCol = byId.get("action");
          const fields = columns.filter((c) => c.id !== "action");
          return (
            <article key={row.id} className="rounded-2xl border border-border bg-background p-4">
              {fields.map((col, index) => (
                <div key={col.id} className={index === 0 ? "mb-3" : "flex items-start justify-between gap-3 py-1.5 text-sm"}>
                  {index === 0 ? (
                    col.cell(row)
                  ) : (
                    <>
                      <span className="shrink-0 text-muted-foreground">{col.header}</span>
                      <span className="min-w-0 wrap-break-word text-right">{col.cell(row)}</span>
                    </>
                  )}
                </div>
              ))}
              {actionCol && <div className="mt-3 flex flex-wrap items-center gap-2">{actionCol.cell(row)}</div>}
            </article>
          );
        })}
        {pages > 1 && (
          <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>
              Page {current + 1} of {pages} · {rows.length} rows
            </span>
            <div className="flex gap-2">
              <Button variant="outline" className="min-h-11" disabled={current === 0} onClick={() => setPage(current - 1)}>
                Previous
              </Button>
              <Button variant="outline" className="min-h-11" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
      <CardContent className="hidden px-0 lg:block">
        <DndContext id={dndId} collisionDetection={closestCenter} onDragEnd={onDragEnd} sensors={sensors}>
          <Table className="min-w-[48rem]">
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id} className="hover:bg-transparent!">
                  <SortableContext items={columnOrder} strategy={horizontalListSortingStrategy}>
                    {group.headers.map((header) => (
                      <DraggableHeader key={header.id} header={header as Header<Features, T, unknown>} label={byId.get(header.id)?.header ?? header.id} />
                    ))}
                  </SortableContext>
                </TableRow>
              ))}
            </TableHeader>
            <TableBody className="divide-y divide-border">
              {data.length === 0 && (
                <TableRow className="hover:bg-transparent!">
                  <TableCell colSpan={columns.length} className="p-8 text-center text-muted-foreground">
                    {empty}
                  </TableCell>
                </TableRow>
              )}
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <SortableContext key={cell.id} items={columnOrder} strategy={horizontalListSortingStrategy}>
                      <DragAlongCell cell={cell as Cell<Features, T, unknown>}>{byId.get(cell.column.id)?.cell(row.original)}</DragAlongCell>
                    </SortableContext>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DndContext>
        {pages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t px-6 py-3 text-sm text-muted-foreground">
            <span>
              Page {current + 1} of {pages} · {rows.length} rows
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const TONES = [
  ["text-orange-700", "bg-orange-400/20"],
  ["text-sky-700", "bg-sky-400/20"],
  ["text-teal-700", "bg-teal-400/20"],
  ["text-red-600", "bg-red-500/20"],
  ["text-blue-700", "bg-blue-500/20"],
];

function toneFor(key: string) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

export function TitleCell({ icon: Icon, title, subtitle }: { icon: LucideIcon; title: ReactNode; subtitle?: ReactNode }) {
  const [fg, bg] = toneFor(typeof title === "string" ? title : String(subtitle ?? ""));
  return (
    <div className="flex min-w-0 items-center justify-start gap-2">
      <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", bg)}>
        <Icon width={18} height={18} className={fg} />
      </div>
      <div className="max-w-64 min-w-0 text-left max-lg:max-w-none">
        <p className="wrap-break-word text-sm font-medium">{title}</p>
        {subtitle && <p className="wrap-break-word text-xs text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}

export function PersonCell({ name, detail }: { name: string; detail?: string | null }) {
  const initials = name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{initials}</span>
      <div className="max-w-56 min-w-0 text-left max-lg:max-w-none">
        <p className="truncate text-sm font-medium max-lg:whitespace-normal max-lg:wrap-break-word">{name}</p>
        {detail && <p className="truncate text-xs text-muted-foreground max-lg:wrap-break-word max-lg:whitespace-normal">{detail}</p>}
      </div>
    </div>
  );
}

export function ProgressCell({ value, label }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const color = pct >= 75 ? "**:data-[slot=progress-indicator]:bg-teal-400" : pct >= 40 ? "**:data-[slot=progress-indicator]:bg-blue-500" : "**:data-[slot=progress-indicator]:bg-orange-400";
  return (
    <div className="flex min-w-28 flex-col gap-1">
      <Progress value={pct} aria-label={label ?? `${pct}%`} className={cn("h-1.5 w-full [&>div]:h-1.5", color)} />
      {label && <span className="text-xs text-muted-foreground">{label}</span>}
    </div>
  );
}
