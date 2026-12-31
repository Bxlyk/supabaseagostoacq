"use client";

import { useState } from "react";
import Link from "next/link";
import { Circle, CircleCheck, CircleDot, Pencil, Plus } from "lucide-react";
import { deleteTask, updateTask } from "@/lib/actions/backoffice";
import { createTask, updateTaskStatus } from "@/lib/actions/staff";
import { formatDate, humanize } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kanban, type KanbanColumnDef } from "@/components/space/backoffice/kanban";
import { SeekerPicker, type SeekerChoice } from "@/components/space/backoffice/seeker-picker";
import { AssigneePicker, type Teammate } from "@/components/space/combobox-11/assignee-picker";
import { ConfirmDialog } from "@/components/space/dialog-block-08/confirm-dialog";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { ActionButton, AreaField, SelectField, TextField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { StatusBadge } from "@/components/space/kit/page";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";

export type TaskItem = {
  id: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  assignee: string | null;
  creator: string | null;
  priority: string;
  status: string;
  dueDate: string | null;
  createdAt: string | null;
  completedAt: string | null;
  seeker: string | null;
  seekerId: string | null;
  seekerCode: string | null;
  client: string | null;
  clientId: string | null;
  jobOrder: { id: string; title: string } | null;
};

export type TaskOptions = {
  staff: Teammate[];
  clients: { value: string; label: string }[];
  jobs: { value: string; label: string; clientId: string }[];
};

const COLUMNS: KanbanColumnDef[] = [
  { id: "pending", title: "To do", icon: Circle, iconClassName: "text-chart-3" },
  { id: "in_progress", title: "In progress", icon: CircleDot, iconClassName: "text-brand" },
  { id: "done", title: "Done", icon: CircleCheck, iconClassName: "text-mint-ink" },
];

export function TasksBoard({ tasks, options, me, today }: { tasks: TaskItem[]; options: TaskOptions; me: string; today: string }) {
  const { run } = useAction();
  const [view, setView] = useState<"all" | "mine" | "cancelled">("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [seen, setSeen] = useState(tasks);
  if (seen !== tasks) {
    setSeen(tasks);
    setMoved({});
  }
  const q = query.trim().toLowerCase();
  const shown = tasks
    .map((t) => ({ ...t, status: moved[t.id] ?? t.status }))
    .filter((t) => (view !== "mine" || t.assigneeId === me) && (!q || `${t.title} ${t.seeker ?? ""} ${t.client ?? ""} ${t.jobOrder?.title ?? ""}`.toLowerCase().includes(q)));
  const card = (t: TaskItem) => {
    const late = t.dueDate && t.dueDate < today && t.status !== "done" && t.status !== "cancelled";
    return (
      <Link href={`/staff/tasks/${t.id}`} className="flex flex-col gap-2">
        <div className="flex items-center gap-2 pr-5">
          <StatusBadge status={t.priority} />
          {t.dueDate && <span className={late ? "text-xs font-medium text-destructive" : "text-xs text-muted-foreground"}>Due {formatDate(t.dueDate)}</span>}
        </div>
        <p className="text-sm leading-snug font-medium">{t.title}</p>
        <div className="flex flex-wrap gap-1.5">
          {[t.seeker, t.client, t.jobOrder?.title].filter(Boolean).map((x) => (
            <Badge key={x} variant="secondary" className="font-normal">
              {x}
            </Badge>
          ))}
        </div>
        <p className="border-t pt-2 text-xs text-muted-foreground">{t.assignee ?? "Unassigned"}</p>
      </Link>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} label="Search tasks" />
        <PillTabs
          label="View"
          value={view}
          onChange={setView}
          items={[
            { value: "all", label: "Everyone" },
            { value: "mine", label: "Mine" },
            { value: "cancelled", label: "Cancelled", count: tasks.filter((t) => t.status === "cancelled").length },
          ]}
        />
        <ActionButton className="sm:ml-auto" onClick={() => setCreating(true)}>
          <Plus /> New task
        </ActionButton>
      </div>
      {tasks.length === 0 ? (
        <EmptyState title="No tasks yet" description="Create a task for yourself or a teammate." action={{ label: "New task", onClick: () => setCreating(true) }} />
      ) : view === "cancelled" ? (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-3">
          {shown.filter((t) => t.status === "cancelled").map((t) => (
            <li key={t.id} className="rounded-xl border bg-card p-3">
              {card(t)}
            </li>
          ))}
          {!shown.some((t) => t.status === "cancelled") && <li className="text-sm text-muted-foreground">No cancelled tasks.</li>}
        </ul>
      ) : (
        <Kanban
          columns={COLUMNS}
          items={shown}
          columnOf={(t) => t.status}
          labelOf={(t) => t.title}
          className="md:grid-cols-3 xl:grid-cols-3"
          render={card}
          onMove={(t, to) => {
            setMoved((m) => ({ ...m, [t.id]: to }));
            run(
              async () => {
                const r = await updateTaskStatus(t.id, to);
                if (!r.ok) setMoved((m) => ({ ...m, [t.id]: t.status }));
                return r;
              },
              { success: `Task moved to ${humanize(to)}.` },
            );
          }}
        />
      )}
      {creating && <TaskDialog options={options} me={me} onClose={() => setCreating(false)} />}
    </div>
  );
}

const NONE = { value: "", label: "None" };

export function TaskActions({ task, options }: { task: TaskItem; options: TaskOptions }) {
  const { call, router } = useAction();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <ActionButton variant="outline" onClick={() => setEditing(true)}>
        <Pencil /> Edit task
      </ActionButton>
      <ConfirmDialog
        title="Delete this task?"
        name={task.title}
        trigger={
          <Button variant="ghost" className="cursor-pointer rounded-full text-destructive">
            Delete task
          </Button>
        }
        onConfirm={async () => {
          const done = await call(() => deleteTask(task.id), "Task deleted.");
          if (done) router.push("/staff/tasks");
          return Boolean(done);
        }}
      />
      {editing && <TaskDialog task={task} options={options} me={null} onClose={() => setEditing(false)} />}
    </>
  );
}

function TaskDialog({ task, options, me, onClose }: { task?: TaskItem; options: TaskOptions; me: string | null; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [assignee, setAssignee] = useState<string | null>(task ? task.assigneeId : me);
  const [priority, setPriority] = useState(task?.priority ?? "normal");
  const [due, setDue] = useState(task?.dueDate ?? "");
  const [seeker, setSeeker] = useState<SeekerChoice | null>(task?.seekerId ? { id: task.seekerId, name: task.seeker ?? "Seeker", candidateCode: task.seekerCode } : null);
  const [picking, setPicking] = useState(false);
  const [client, setClient] = useState(task?.clientId ?? "");
  const [job, setJob] = useState(task?.jobOrder?.id ?? "");
  const jobs = options.jobs.filter((j) => !client || j.clientId === client || j.value === job);
  const input = () => ({
    title,
    description,
    assignedTo: assignee,
    priority,
    dueDate: due || null,
    relatedSeekerId: seeker?.id ?? null,
    relatedClientId: client || null,
    relatedJobOrderId: job || null,
  });
  return (
    <FormDialog
      title={task ? "Edit task" : "New task"}
      onClose={onClose}
      submitLabel={task ? "Save task" : "Create task"}
      pending={pending}
      error={error}
      disabled={!title.trim()}
      onSubmit={() =>
        task
          ? run(() => updateTask(task.id, input()), { success: "Task saved.", then: onClose })
          : run(() => createTask(input()), { success: "Task created.", then: onClose })
      }
    >
      <TextField label="Title" maxLength={200} required value={title} onChange={(e) => setTitle(e.target.value)} />
      <AreaField label="Details" maxLength={4000} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
      <AssigneePicker className="max-w-none" people={options.staff} value={assignee} onChange={setAssignee} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)} options={["low", "normal", "high", "urgent"].map((v) => ({ value: v, label: humanize(v) }))} />
        <TextField label="Due date" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        <SelectField
          label="Employer"
          value={client}
          onChange={(e) => {
            setClient(e.target.value);
            setJob("");
          }}
          options={[NONE, ...options.clients]}
        />
        <SelectField label="Job order" value={job} onChange={(e) => setJob(e.target.value)} options={[NONE, ...jobs]} />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">Seeker:</span>
        <span className="text-muted-foreground">{seeker?.name ?? "None"}</span>
        <ActionButton size="sm" variant="outline" onClick={() => setPicking((v) => !v)}>{picking ? "Done choosing" : "Choose seeker"}</ActionButton>
        {seeker && <ActionButton size="sm" variant="ghost" onClick={() => setSeeker(null)}>Clear</ActionButton>}
      </div>
      {picking && (
        <SeekerPicker
          label="Seeker"
          value={seeker}
          onChange={(s) => {
            setSeeker(s);
            setPicking(false);
          }}
        />
      )}
    </FormDialog>
  );
}

export function TaskStatusButtons({ id, status }: { id: string; status: string }) {
  const { pending, run } = useAction();
  return (
    <div className="flex flex-wrap gap-2">
      {["pending", "in_progress", "done", "cancelled"].map((s) => (
        <ActionButton key={s} variant={s === status ? "default" : "outline"} disabled={pending || s === status} onClick={() => run(() => updateTaskStatus(id, s), { success: "Task updated." })}>
          {humanize(s)}
        </ActionButton>
      ))}
    </div>
  );
}
