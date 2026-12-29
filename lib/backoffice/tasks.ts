import "server-only";
import type { TaskItem, TaskOptions } from "@/components/space/backoffice/tasks-board";
import { companyOf, loadStaff, nameOf } from "@/lib/backoffice/people";
import { loadEmployerOptions, loadJobOrderOptions, type loadTask } from "@/lib/data/backoffice";

type Loaded = Extract<Awaited<ReturnType<typeof loadTask>>, { ok: true }>["data"];

export function toTaskItem(t: Loaded): TaskItem {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    assigneeId: t.assigned_to,
    assignee: t.assigned_to ? nameOf(t.assignee) : null,
    creator: t.created_by ? nameOf(t.creator) : null,
    priority: t.priority ?? "normal",
    status: t.status ?? "pending",
    dueDate: t.due_date,
    createdAt: t.created_at,
    completedAt: t.completed_at,
    seeker: t.related_seeker_id ? nameOf(t.seeker) : null,
    seekerId: t.related_seeker_id,
    seekerCode: t.seeker?.candidateCode ?? null,
    client: t.related_client_id ? companyOf(t.employer) : null,
    clientId: t.related_client_id,
    jobOrder: t.related_job_order_id ? { id: t.related_job_order_id, title: t.jobTitle ?? "Job order" } : null,
  };
}

export async function loadTaskOptions(): Promise<{ options: TaskOptions; error: string | null }> {
  const [staff, clients, jobs] = await Promise.all([loadStaff(), loadEmployerOptions(), loadJobOrderOptions()]);
  return {
    error: staff.error?.message ?? (!clients.ok ? clients.error : !jobs.ok ? jobs.error : null),
    options: {
      staff: staff.staff,
      clients: clients.ok ? clients.data.map((c) => ({ value: c.id, label: c.company })) : [],
      jobs: jobs.ok ? jobs.data.map((j) => ({ value: j.id, clientId: j.clientId, label: `${j.title} · ${j.company}` })) : [],
    },
  };
}
