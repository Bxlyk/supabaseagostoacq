import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { loadTaskOptions, toTaskItem } from "@/lib/backoffice/tasks";
import { loadTask } from "@/lib/data/backoffice";
import { formatDate } from "@/lib/format";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { TaskActions, TaskStatusButtons } from "@/components/space/backoffice/tasks-board";
import { Detail, LoadError, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Task" };

export default async function TaskPage({ params }: PageProps<"/staff/tasks/[id]">) {
  await requireRole(["staff", "admin"]);
  const { id } = await params;
  const [result, { options, error }] = await Promise.all([loadTask(id), loadTaskOptions()]);
  if (!result.ok) {
    if (result.error === "Task not found.") notFound();
    return <div className="p-6"><LoadError message={result.error} /></div>;
  }
  const t = toTaskItem(result.data);
  return (
    <BackOfficePage title={t.title} back={{ href: "/staff/tasks", label: "Tasks" }} eyebrow={<StatusBadge status={t.status} />} actions={<TaskActions task={t} options={options} />}>
      <LoadError message={error} />
      <Panel title="Details">
        <p className="text-sm whitespace-pre-line">{t.description || "No details."}</p>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Detail label="Assignee">{t.assignee ?? "Unassigned"}</Detail>
          <Detail label="Priority"><StatusBadge status={t.priority} /></Detail>
          <Detail label="Due">{formatDate(t.dueDate)}</Detail>
          <Detail label={t.completedAt ? "Completed" : "Created"}>{formatDate(t.completedAt ?? t.createdAt)}</Detail>
          <Detail label="Created by">{t.creator ?? "—"}</Detail>
          <Detail label="Seeker">{t.seekerId ? <Link className="text-brand hover:underline" href={`/staff/people/${t.seekerId}`}>{t.seeker}</Link> : "—"}</Detail>
          <Detail label="Employer">{t.clientId ? <Link className="text-brand hover:underline" href={`/staff/people/${t.clientId}`}>{t.client}</Link> : "—"}</Detail>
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
