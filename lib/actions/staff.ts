"use server";

import { revalidatePath } from "next/cache";
import { actor } from "@/lib/actions/actor";
import { dbError, fail, type ActionResult } from "@/lib/actions/result";
import { isDate, isId, isObject, isOptionalId, text } from "@/lib/actions/validate";
import { APP_ROLES, type AppRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

const TASK_STATUSES = ["pending", "in_progress", "done", "cancelled"] as const;
const TASK_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

function isRole(value: string): value is AppRole {
  return (APP_ROLES as readonly string[]).includes(value);
}

function refreshStaff() {
  revalidatePath("/staff", "layout");
  revalidatePath("/admin", "layout");
}

export async function createTask(input: {
  title: string;
  description?: string | null;
  assignedTo?: string | null;
  relatedSeekerId?: string | null;
  relatedClientId?: string | null;
  relatedJobOrderId?: string | null;
  priority?: string;
  dueDate?: string | null;
}): Promise<ActionResult<{ taskId: string }>> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isObject(input)) return fail("Add a task title.");
  const title = text(input.title, 200);
  if (!title) return fail("Add a task title.");
  const priority = input.priority ?? "normal";
  if (!(TASK_PRIORITIES as readonly string[]).includes(priority)) return fail("Pick a priority.");
  if (![input.assignedTo, input.relatedSeekerId, input.relatedClientId, input.relatedJobOrderId].every(isOptionalId)) return fail("One of the linked records is not valid.");
  if (input.dueDate && !isDate(input.dueDate)) return fail("Pick a due date.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      title,
      description: text(input.description, 4000),
      assigned_to: input.assignedTo || null,
      related_seeker_id: input.relatedSeekerId || null,
      related_client_id: input.relatedClientId || null,
      related_job_order_id: input.relatedJobOrderId || null,
      priority,
      due_date: input.dueDate || null,
      created_by: who.user.id,
    })
    .select("id")
    .single();
  if (error || !data) return dbError(error, "Could not create the task.");
  refreshStaff();
  return { ok: true, data: { taskId: data.id } };
}

export async function updateTaskStatus(taskId: string, status: string): Promise<ActionResult> {
  const who = await actor(["staff", "admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(taskId)) return fail("Task not found.");
  if (!(TASK_STATUSES as readonly string[]).includes(status)) return fail("Pick a status.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ status }).eq("id", taskId).select("id");
  if (error) return dbError(error, "Could not update the task.");
  if (!data?.length) return fail("Task not found.");
  refreshStaff();
  return { ok: true };
}

/** Admin only. The database refuses to demote the last admin and logs the change. */
export async function setUserRole(userId: string, role: string): Promise<ActionResult> {
  const who = await actor(["admin"]);
  if ("error" in who) return fail(who.error);
  if (!isId(userId)) return fail("User not found.");
  if (!isRole(role)) return fail("Pick a role.");
  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("admin_set_user_role", { p_user_id: userId, p_role: role });
  if (error) return dbError(error, "Could not change that role.");
  refreshStaff();
  return { ok: true };
}
