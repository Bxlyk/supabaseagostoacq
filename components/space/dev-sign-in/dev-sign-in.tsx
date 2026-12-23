"use client";

import { useState, useTransition } from "react";
import { Briefcase, Building2, Loader2, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { devSignInAs } from "@/app/(auth)/dev-actions";
import type { AppRole } from "@/lib/auth/roles";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";

const ROLES: { role: AppRole; label: string; icon: LucideIcon }[] = [
  { role: "admin", label: "Admin", icon: ShieldCheck },
  { role: "staff", label: "Staff", icon: Briefcase },
  { role: "client", label: "Employer", icon: Building2 },
  { role: "seeker", label: "Seeker", icon: UserRound },
];

/** Space button-group-01, one button per role. Only rendered when NODE_ENV=development. */
export function DevSignIn({ disabled, onError }: { disabled?: boolean; onError: (message: string) => void }) {
  const [pendingRole, setPendingRole] = useState<AppRole | null>(null);
  const [pending, startTransition] = useTransition();

  const signInAs = (role: AppRole) =>
    startTransition(async () => {
      setPendingRole(role);
      onError("");
      const result = await devSignInAs(role);
      if (result?.error) onError(result.error);
      setPendingRole(null);
    });

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border p-3">
      <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Dev only · sign in as</span>
      <ButtonGroup aria-label="Dev sign in as role">
        {ROLES.map(({ role, label, icon: Icon }) => (
          <Button
            key={role}
            type="button"
            variant="outline"
            disabled={disabled || pending}
            onClick={() => signInAs(role)}
            className="cursor-pointer gap-1.5"
            data-testid={`dev-sign-in-${role}`}
          >
            {pendingRole === role ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4" />}
            {label}
          </Button>
        ))}
      </ButtonGroup>
    </div>
  );
}
