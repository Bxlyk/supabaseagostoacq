import type { Metadata } from "next";
import { isAppRole } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import { nameOf } from "@/lib/backoffice/people";
import { loadAccountAccess, loadRoleHistory, loadUsers } from "@/lib/data/admin";
import { formatDateTime, humanize } from "@/lib/format";
import { InviteStaff } from "@/components/space/backoffice/account-access";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { UsersTable, type UserRow } from "@/components/space/backoffice/users-table";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError, Panel } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Users" };

const label = (r: string) => (r === "client" ? "Employer" : humanize(r));

async function allUsers() {
  const first = await loadUsers({ pageSize: 200 });
  if (!first.ok) return first;
  const users = [...first.data.users];
  for (let page = 2; users.length < Math.min(first.data.total, 2000); page++) {
    const next = await loadUsers({ page, pageSize: 200 });
    if (!next.ok) return next;
    if (!next.data.users.length) break;
    users.push(...next.data.users);
  }
  return { ok: true as const, data: users };
}

export default async function UsersPage() {
  const me = await requireRole(["admin"]);
  const [result, history, access] = await Promise.all([allUsers(), loadRoleHistory(), loadAccountAccess()]);
  const off = access.ok ? access.data.deactivated : {};
  const events = access.ok ? access.data.events.slice(0, 20) : [];
  const users: UserRow[] = (result.ok ? result.data : []).flatMap((p) =>
    isAppRole(p.role)
      ? [{ id: p.id, name: p.full_name || p.email, email: p.email, role: p.role, joined: p.created_at, deactivated: Boolean(off[p.id]), detail: (p.role === "client" ? p.company : p.role === "seeker" ? p.candidateCode : null) ?? null }]
      : [],
  );
  const changes = history.ok ? history.data.slice(0, 20) : [];
  return (
    <BackOfficePage title="Users" description="Everyone with an account. Role and access changes are logged." actions={<InviteStaff />}>
      <LoadError message={!result.ok ? result.error : !history.ok ? history.error : !access.ok ? access.error : null} />
      {result.ok && (users.length === 0 ? <EmptyState title="No users yet" description="Invite staff, or wait for seekers and employers to sign up." /> : <UsersTable users={users} me={me.id} />)}
      <Panel title="Recent role changes">
        {changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No role changes yet.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {changes.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span>
                  <span className="font-medium">{nameOf(c.user, "User")}</span>: {label(c.old_role)} → {label(c.new_role)}
                  {c.changed_by && <span className="text-muted-foreground"> by {nameOf(c.changedBy, "an admin")}</span>}
                </span>
                <span className="text-muted-foreground">{formatDateTime(c.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Invites and access changes">
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No invites or access changes yet.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{nameOf(e.user, e.email)}</span>: {humanize(e.event)}
                  {e.changed_by && <span className="text-muted-foreground"> by {nameOf(e.changedBy, "an admin")}</span>}
                  {e.reason && <span className="block text-muted-foreground">{e.reason}</span>}
                </span>
                <span className="text-muted-foreground">{formatDateTime(e.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </BackOfficePage>
  );
}
