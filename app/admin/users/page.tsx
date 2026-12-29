import type { Metadata } from "next";
import { isAppRole } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import { formatDateTime, humanize } from "@/lib/format";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { UsersTable, type UserRow } from "@/components/space/backoffice/users-table";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError, Panel } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Users" };

const label = (r: string) => (r === "client" ? "Employer" : humanize(r));

export default async function UsersPage() {
  const me = await requireRole(["admin"]);
  const supabase = await createClient();
  const [profiles, seekers, clients, changes] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, role, created_at").order("created_at", { ascending: false }).limit(1000),
    supabase.from("seeker_profiles").select("id, candidate_code").limit(1000),
    supabase.from("client_profiles").select("id, company_name").limit(1000),
    supabase.from("role_changes").select("id, user_id, old_role, new_role, changed_by, created_at").order("created_at", { ascending: false }).limit(20),
  ]);
  const codes = new Map((seekers.data ?? []).map((s) => [s.id, s.candidate_code]));
  const companies = new Map((clients.data ?? []).map((c) => [c.id, c.company_name]));
  const users: UserRow[] = (profiles.data ?? []).flatMap((p) =>
    isAppRole(p.role)
      ? [{ id: p.id, name: p.full_name || p.email, email: p.email, role: p.role, joined: p.created_at, detail: (p.role === "client" ? companies.get(p.id) : p.role === "seeker" ? codes.get(p.id) : null) ?? null }]
      : [],
  );
  const names = new Map(users.map((u) => [u.id, u.name]));
  return (
    <BackOfficePage title="Users" description="Everyone with an account. Role changes are logged.">
      <LoadError message={loadError(profiles.error ?? seekers.error ?? clients.error ?? changes.error, "Could not load users.")} />
      {!profiles.error && (users.length === 0 ? <EmptyState title="No users yet" description="New sign-ups will appear here." /> : <UsersTable users={users} me={me.id} />)}
      <Panel title="Recent role changes">
        {(changes.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">No role changes yet.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {(changes.data ?? []).map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span>
                  <span className="font-medium">{names.get(c.user_id) ?? "User"}</span>: {label(c.old_role)} → {label(c.new_role)}
                  {c.changed_by && <span className="text-muted-foreground"> by {names.get(c.changed_by) ?? "an admin"}</span>}
                </span>
                <span className="text-muted-foreground">{formatDateTime(c.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </BackOfficePage>
  );
}
