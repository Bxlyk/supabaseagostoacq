"use client";

import { useState } from "react";
import Link from "next/link";
import { setUserRole } from "@/lib/actions/staff";
import { APP_ROLES, type AppRole } from "@/lib/auth/roles";
import { formatDate } from "@/lib/format";
import { AccountAccessButton } from "@/components/space/backoffice/account-access";
import { DataTable, PersonCell } from "@/components/space/datatable-10/data-table";
import { ActionButton, SelectField, useAction } from "@/components/space/kit/actions";
import { FormDialog } from "@/components/space/kit/form-dialog";
import { StatusBadge } from "@/components/space/kit/page";
import { PillTabs, SearchInput } from "@/components/space/kit/toolbar";

export type UserRow = { id: string; name: string; email: string; role: AppRole; detail: string | null; joined: string | null; deactivated: boolean };

export function roleLabel(role: AppRole) {
  switch (role) {
    case "seeker": return "Seeker";
    case "client": return "Employer";
    case "staff": return "Staff";
    case "admin": return "Admin";
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

function access(role: AppRole) {
  switch (role) {
    case "seeker": return "Job search tools and their own applications.";
    case "client": return "Their company's job orders and anonymous candidates.";
    case "staff": return "The recruiting back office, including candidate names and contact details.";
    case "admin": return "Full access, including reports, hires and user roles.";
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

const TONE = { seeker: "muted", client: "info", staff: "good", admin: "warn" } as const;

export function UsersTable({ users, me }: { users: UserRow[]; me: string }) {
  const [role, setRole] = useState<AppRole | "all">("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<UserRow | null>(null);
  const q = query.trim().toLowerCase();
  const rows = users.filter((u) => (role === "all" || u.role === role) && (!q || `${u.name} ${u.email} ${u.detail ?? ""}`.toLowerCase().includes(q)));
  return (
    <>
      <DataTable
        id="admin-users"
        title="All users"
        description="Change what someone can access."
        rows={rows}
        empty="No users match."
        toolbar={
          <>
            <SearchInput value={query} onChange={setQuery} label="Search users" />
            <PillTabs
              label="Role"
              value={role}
              onChange={setRole}
              items={[{ value: "all" as const, label: "All", count: users.length }, ...APP_ROLES.map((r) => ({ value: r, label: roleLabel(r), count: users.filter((u) => u.role === r).length }))]}
            />
          </>
        }
        columns={[
          { id: "user", header: "User", cell: (u) => <Link href={`/staff/people/${u.id}`} aria-label={`Open ${u.name}`} className="block hover:underline"><PersonCell name={u.name} detail={u.email} /></Link> },
          {
            id: "role",
            header: "Role",
            cell: (u) => (
              <span className="flex flex-wrap gap-1">
                <StatusBadge status={u.role} label={roleLabel(u.role)} tone={TONE[u.role]} />
                {u.deactivated && <StatusBadge status="deactivated" label="Deactivated" tone="bad" />}
              </span>
            ),
          },
          { id: "detail", header: "Code or company", cell: (u) => u.detail ?? "—" },
          { id: "joined", header: "Joined", cell: (u) => formatDate(u.joined) },
          {
            id: "action",
            header: "Action",
            cell: (u) =>
              u.id === me ? (
                <span className="text-xs text-muted-foreground">You</span>
              ) : (
                <span className="flex flex-wrap gap-1.5">
                  <ActionButton size="sm" variant="outline" aria-label={`Change role for ${u.name}`} onClick={() => setEditing(u)}>
                    Change role
                  </ActionButton>
                  <AccountAccessButton userId={u.id} name={u.name} deactivated={u.deactivated} />
                </span>
              ),
          },
        ]}
      />
      {editing && <RoleDialog user={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function RoleDialog({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const { pending, error, run } = useAction();
  const [role, setRole] = useState<AppRole>(user.role);
  return (
    <FormDialog
      title={`Change role for ${user.name}`}
      description={user.email}
      onClose={onClose}
      submitLabel="Save role"
      pending={pending}
      error={error}
      disabled={role === user.role}
      onSubmit={() => run(() => setUserRole(user.id, role), { success: `${user.name} is now ${roleLabel(role)}.`, then: onClose })}
    >
      <SelectField label="Role" value={role} onChange={(e) => setRole(e.target.value as AppRole)} options={APP_ROLES.map((r) => ({ value: r, label: roleLabel(r) }))} />
      <p className="rounded-lg bg-muted p-3 text-sm">{access(role)}</p>
    </FormDialog>
  );
}
