import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadTaskOptions, toTaskItem } from "@/lib/backoffice/tasks";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadTasks } from "@/lib/data/backoffice";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { TasksBoard } from "@/components/space/backoffice/tasks-board";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage() {
  const user = await requireRole(["staff", "admin"]);
  const [result, { options, error }] = await Promise.all([loadTasks(), loadTaskOptions()]);
  return (
    <BackOfficePage title="Tasks" description="Follow-ups for the recruiting team.">
      <LoadError message={result.ok ? error : result.error} />
      {result.ok && <TasksBoard tasks={result.data.map(toTaskItem)} me={user.id} today={zonedDateKey(new Date())} options={options} />}
    </BackOfficePage>
  );
}
