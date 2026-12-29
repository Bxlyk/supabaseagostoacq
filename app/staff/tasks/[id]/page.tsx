import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { loadTasks } from "@/lib/backoffice/tasks";
import { formatDate, isUuid } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { TaskStatusButtons } from "@/components/space/backoffice/tasks-board";
import { Detail, LoadError, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Task" };

export default async function TaskPage({ params }: PageProps<"/staff/tasks/[id]">) {
  await requireRole(["staff", "admin"]);
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { tasks, error } = await loadTasks(id);
  const t = tasks[0];
  if (!t) {
    if (error) return <div className="p-6"><LoadError message={loadError(error, "Could not load this task.")} /></div>;
    notFound();
  }
  return (
    <BackOfficePage title={t.title} back={{ href: "/staff/tasks", label: "Tasks" }} eyebrow={<StatusBadge status={t.status} />}>
      <LoadError message={loadError(error, "Could not load every detail of this task.")} />
      <Panel title="Details">
        <p className="text-sm whitespace-pre-line">{t.description || "No details."}</p>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Detail label="Assignee">{t.assignee ?? "Unassigned"}</Detail>
          <Detail label="Priority"><StatusBadge status={t.priority} /></Detail>
          <Detail label="Due">{formatDate(t.dueDate)}</Detail>
          <Detail label={t.completedAt ? "Completed" : "Created"}>{formatDate(t.completedAt ?? t.createdAt)}</Detail>
          <Detail label="Created by">{t.creator ?? "—"}</Detail>
          <Detail label="Seeker">{t.seeker ?? "—"}</Detail>
          <Detail label="Employer">{t.client ?? "—"}</Detail>
          <Detail label="Job order">
            {t.jobOrder ? <Link className="text-brand hover:underline" href={`/staff/job-orders/${t.jobOrder.id}`}>{t.jobOrder.title}</Link> : "—"}
          </Detail>
        </dl>
      </Panel>
      <Panel title="Status">
        <TaskStatusButtons id={t.id} status={t.status} />
      </Panel>
    </BackOfficePage>
  );
}
