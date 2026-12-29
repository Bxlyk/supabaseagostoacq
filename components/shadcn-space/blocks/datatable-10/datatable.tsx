"use client";

import React, { CSSProperties } from "react";
import {
    createColumnHelper,
    flexRender,
    Header,
    Cell,
    useTable,
    tableFeatures,
    columnVisibilityFeature,
    columnSizingFeature,
    columnOrderingFeature,
} from "@tanstack/react-table";
import {
    DndContext,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    closestCenter,
    type DragEndEvent,
    useSensor,
    useSensors,
} from "@dnd-kit/core";
import {
    SortableContext,
    arrayMove,
    horizontalListSortingStrategy,
    useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, LucideIcon, AppWindowMac, HandMetal, Megaphone, Contrast, Brush, FolderPlus, FolderPen, FolderMinus, Eye, Pen, Trash } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface TableAction {
    icon: LucideIcon;
    listtitle: string;
}

interface ProjectData {
    project: string;
    date: string;
    budget: string;
    icon: LucideIcon;
    iconcolor: string;
    iconbg: string;
    avatar: string;
    name: string;
    handle: string;
    progress: number;
    progressColor: string;
}

const tableActionData: TableAction[] = [
    { icon: FolderPlus, listtitle: "Add" },
    { icon: FolderPen, listtitle: "Edit" },
    { icon: FolderMinus, listtitle: "Delete" },
];

const checkboxTableData: ProjectData[] = [
    {
        project: 'Web App Project',
        date: "04 June 2026",
        budget: '12,000',
        icon: AppWindowMac,
        iconcolor: 'text-orange-400',
        iconbg: 'bg-orange-400/20',
        avatar: "https://images.shadcnspace.com/assets/profiles/user-11.jpg",
        name: 'Olivia Rhye',
        handle: 'olivia@ui.com',
        progress: 60,
        progressColor: '**:data-[slot=progress-indicator]:bg-orange-400'
    },
    {
        project: 'MaterialM Admin',
        date: "09 January 2026",
        budget: '8000',
        icon: HandMetal,
        iconcolor: 'text-sky-400',
        iconbg: 'bg-sky-400/20',
        avatar: "https://images.shadcnspace.com/assets/profiles/user-8.jpg",
        name: 'Barbara Steele',
        handle: 'steele@ui.com',
        progress: 30,
        progressColor: '**:data-[slot=progress-indicator]:bg-blue-500'
    },
    {
        project: 'Digital Marketing',
        date: "15 April 2026",
        budget: '15,000',
        icon: Megaphone,
        iconcolor: 'text-teal-400',
        iconbg: 'bg-teal-400/20',
        avatar: "https://images.shadcnspace.com/assets/profiles/user-3.jpg",
        name: 'Leonard Gordon',
        handle: 'olivia@ui.com',
        progress: 45,
        progressColor: '**:data-[slot=progress-indicator]:bg-amber-300'
    },
    {
        project: 'Shadcn Space Design',
        date: "30 March 2026",
        budget: '1000',
        icon: Contrast,
        iconcolor: 'text-red-500',
        iconbg: 'bg-red-500/20',
        avatar: "https://images.shadcnspace.com/assets/profiles/user-4.jpg",
        name: 'Evelyn Pope',
        handle: 'steele@ui.com',
        progress: 37,
        progressColor: '**:data-[slot=progress-indicator]:bg-red-500'
    },
    {
        project: 'Graphic Design',
        date: "23 October 2026",
        budget: '7000',
        icon: Brush,
        iconcolor: 'text-blue-500',
        iconbg: 'bg-blue-500/20',
        avatar: "https://images.shadcnspace.com/assets/profiles/user-5.jpg",
        name: 'Tommy Garza',
        handle: 'olivia@ui.com',
        progress: 87,
        progressColor: '**:data-[slot=progress-indicator]:bg-teal-400'
    },
];

const features = tableFeatures({ columnVisibilityFeature, columnSizingFeature, columnOrderingFeature });

type Features = typeof features;

const columnHelper = createColumnHelper<Features, ProjectData>();

const columns = columnHelper.columns([
    columnHelper.accessor("project", {
        id: "project",
        header: () => <span>Project Name</span>,
        cell: (info) => {
            const item = info.row.original;
            return (
                <div className="flex items-center justify-start gap-2">
                    <div className={cn("h-9 w-9 rounded-full flex items-center justify-center", item.iconbg)}>
                        <item.icon width={18} height={18} className={cn(item.iconcolor)} />
                    </div>
                    <div className="text-left">
                        <h6 className="text-sm font-medium">{item.project}</h6>
                        <p className="text-xs text-muted-foreground">{item.date}</p>
                    </div>
                </div>
            );
        }
    }),
    columnHelper.accessor("budget", {
        id: "budget",
        header: () => <span>Budget</span>,
        cell: (info) => (
            <p className="text-sm text-foreground w-fit">
                ${info.getValue()}
            </p>
        ),
    }),
    columnHelper.accessor("name", {
        id: "manager",
        header: () => <span>Manager</span>,
        cell: (info) => {
            const item = info.row.original;
            return (
                <div className="flex gap-3 items-center">
                    <img src={item.avatar} alt="icon" className="h-9 w-9 rounded-full" width={36} height={36} />
                    <div className="truncate line-clamp-2 max-w-56 text-left">
                        <h6 className="text-sm font-medium">{item.name}</h6>
                        <p className="text-sm text-muted-foreground">{item.handle}</p>
                    </div>
                </div>
            );
        }
    }),
    columnHelper.accessor("progress", {
        id: "progress",
        header: () => <span>Progress</span>,
        cell: (info) => (
            <div>
                <Progress
                    value={info.getValue()}
                    className={cn("w-full h-1.5 [&>div]:h-1.5", `${info.row.original.progressColor}`)}
                />
            </div>
        ),
    }),
    columnHelper.display({
        id: "action",
        header: () => <span>Action</span>,
        cell: () => (
            <div className="flex items-center justify-center gap-3">
                <Trash size={16} className="cursor-pointer text-foreground hover:text-red-400" />
                <Eye size={16} className="cursor-pointer text-foreground hover:text-foreground/80" />
                <Pen size={16} className="cursor-pointer text-foreground hover:text-foreground/80" />
            </div>
        ),
    }),
]);

const DraggableTableHeader = ({
    header,
}: {
    header: Header<Features, ProjectData, any>;
}) => {
    const isActionColumn = header.id === "action";
    const { attributes, isDragging, listeners, setNodeRef, transform } =
        useSortable({
            id: header.id,
            disabled: isActionColumn,
        });

    const style: CSSProperties = {
        opacity: isDragging ? 0.8 : 1,
        position: "relative",
        transform: CSS.Translate.toString(transform),
        transition: "width transform 0.2s ease-in-out",
        whiteSpace: "nowrap",
        width: header.column.getSize(),
        zIndex: isDragging ? 1 : 0,
    };

    return (
        <TableHead
            ref={setNodeRef}
            style={style}
            {...(isActionColumn ? {} : attributes)}
            {...(isActionColumn ? {} : listeners)}
            className={cn(
                "p-3 w-fit!",
                header.id === "project" && "ps-6",
                isActionColumn && "pe-6"
            )}
        >
            <div className={`flex items-center gap-2 ${isActionColumn ? "justify-center w-auto" : "w-fit"}`}>
                {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                {!isActionColumn && (
                    <button {...attributes} {...listeners}>
                        <GripVertical
                            className="cursor-grab text-muted-foreground"
                            size={16}
                        />
                    </button>
                )}
            </div>
        </TableHead>
    );
};

const DragAlongCell = ({ cell }: { cell: Cell<Features, ProjectData, any> }) => {
    const isActionColumn = cell.column.id === "action";
    const { isDragging, setNodeRef, transform } = useSortable({
        id: cell.column.id,
        disabled: isActionColumn,
    });

    const style: CSSProperties = {
        opacity: isDragging ? 0.8 : 1,
        position: "relative",
        transform: CSS.Translate.toString(transform),
        transition: "width transform 0.2s ease-in-out",
        width: cell.column.getSize(),
        zIndex: isDragging ? 1 : 0,
    };

    return (
        <TableCell
            style={style}
            ref={setNodeRef}
            className={cn(
                "p-3 w-fit!",
                cell.column.id === "project" && "ps-6",
                cell.column.id === "action" && "pe-6"
            )}
        >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
    );
};

function Columndragdrop() {
    const [data] = React.useState(() => [...checkboxTableData]);
    const [columnOrder, setColumnOrder] = React.useState<string[]>(
        columns.map((c) => c.id!),
    );

    const table = useTable({
        features,
        data,
        columns,
        state: {
            columnOrder,
        },
        onColumnOrderChange: setColumnOrder,
        debugColumns: true,
        debugTable: true,
        debugHeaders: true,
    });

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (active && over && active.id !== over.id) {
            setColumnOrder((columnOrder) => {
                const oldIndex = columnOrder.indexOf(active.id as string);
                const newIndex = columnOrder.indexOf(over.id as string);
                return arrayMove(columnOrder, oldIndex, newIndex);
            });
        }
    };

    const sensors = useSensors(
        useSensor(MouseSensor, {}),
        useSensor(TouchSensor, {}),
        useSensor(KeyboardSensor, {}),
    );

    return (
        <div className="lg:py-20 sm:py-16 py-8 px-4 max-w-4xl mx-auto">
            <Card className="w-full rounded-md border-0 overflow-hidden pb-0 pt-6 gap-6">
                <CardHeader className='px-6'>
                    <CardTitle>Top Projects</CardTitle>
                    <CardDescription>Checkout the statistics of top projects</CardDescription>
                </CardHeader>
                <CardContent className="px-0">
                    <DndContext
                        collisionDetection={closestCenter}
                        onDragEnd={handleDragEnd}
                        sensors={sensors}
                    >
                        <Table className="min-w-2xl overflow-hidden">
                            <TableHeader>
                                {table.getHeaderGroups().map((headerGroup) => (
                                    <TableRow key={headerGroup.id} className="hover:bg-transparent!">
                                        <SortableContext
                                            items={columnOrder}
                                            strategy={horizontalListSortingStrategy}
                                        >
                                            {headerGroup.headers.map((header) => (
                                                <DraggableTableHeader key={header.id} header={header} />
                                            ))}
                                        </SortableContext>
                                    </TableRow>
                                ))}
                            </TableHeader>
                            <TableBody className="divide-y divide-border dark:divide-darkborder">
                                {table.getRowModel().rows.map((row) => (
                                    <TableRow key={row.id}>
                                        {row.getVisibleCells().map((cell) => (
                                            <SortableContext
                                                key={cell.id}
                                                items={columnOrder}
                                                strategy={horizontalListSortingStrategy}
                                            >
                                                <DragAlongCell key={cell.id} cell={cell} />
                                            </SortableContext>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </DndContext>
                </CardContent>
            </Card>
        </div>
    );
}

export default Columndragdrop;
