import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadStaff } from "@/lib/backoffice/people";
import { loadTasks } from "@/lib/backoffice/tasks";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { TasksBoard } from "@/components/space/backoffice/tasks-board";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage() {
  const user = await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const [{ tasks, error }, staff, seekers, clients, jobs] = await Promise.all([
    loadTasks(),
    loadStaff(),
    supabase.from("profiles").select("id, full_name, email").eq("role", "seeker").order("full_name").limit(500),
    supabase.from("client_profiles").select("id, company_name").order("company_name").limit(500),
    supabase.from("job_orders").select("id, title, client_id").order("created_at", { ascending: false }).limit(300),
  ]);
  const companies = new Map((clients.data ?? []).map((c) => [c.id, c.company_name || "Unnamed company"]));
  return (
    <BackOfficePage title="Tasks" description="Follow-ups for the recruiting team.">
      <LoadError message={loadError(error ?? staff.error ?? seekers.error ?? clients.error ?? jobs.error, "Could not load tasks.")} />
      {!error && (
        <TasksBoard
          tasks={tasks}
          me={user.id}
          today={zonedDateKey(new Date())}
          options={{
            staff: staff.staff,
            seekers: (seekers.data ?? []).map((s) => ({ value: s.id, label: s.full_name || s.email })),
            clients: [...companies].map(([value, label]) => ({ value, label })),
            jobs: (jobs.data ?? []).map((j) => ({ value: j.id, clientId: j.client_id, label: `${j.title} · ${companies.get(j.client_id) ?? "Client"}` })),
          }}
        />
      )}
    </BackOfficePage>
  );
}
