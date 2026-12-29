import "server-only";
import type { TaskItem } from "@/components/space/backoffice/tasks-board";
import { companyName, loadPeople, personName } from "@/lib/backoffice/people";
import { createClient } from "@/lib/supabase/server";

export async function loadTasks(id?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("tasks")
    .select("id, title, description, assigned_to, created_by, priority, status, due_date, created_at, completed_at, related_seeker_id, related_client_id, related_job_order_id, job_orders(title)")
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(300);
  if (id) query = query.eq("id", id);
  const { data, error } = await query;
  const rows = data ?? [];
  const { people, error: peopleError } = await loadPeople(rows.flatMap((t) => [t.assigned_to, t.created_by, t.related_seeker_id, t.related_client_id]));
  const tasks: TaskItem[] = rows.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    assigneeId: t.assigned_to,
    assignee: t.assigned_to ? personName(people, t.assigned_to) : null,
    creator: t.created_by ? personName(people, t.created_by) : null,
    priority: t.priority ?? "normal",
    status: t.status ?? "pending",
    dueDate: t.due_date,
    createdAt: t.created_at,
    completedAt: t.completed_at,
    seeker: t.related_seeker_id ? personName(people, t.related_seeker_id) : null,
    client: t.related_client_id ? companyName(people, t.related_client_id) : null,
    jobOrder: t.related_job_order_id ? { id: t.related_job_order_id, title: t.job_orders?.title ?? "Job order" } : null,
  }));
  return { tasks, error: error ?? peopleError };
}
