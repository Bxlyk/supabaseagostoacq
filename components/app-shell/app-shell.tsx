import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import type { CurrentUser } from "@/lib/auth/session";
import { navForRole, roleLabel } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { NavLinks } from "@/components/app-shell/nav-links";

export function AppShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  const items = navForRole(user.role);

  return (
    <div className="flex min-h-svh flex-1 flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-6 border-b border-sidebar-border bg-sidebar p-4 md:w-64 md:border-r md:border-b-0 md:p-6">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/brand/acq-mark.png" alt="" width={32} height={32} className="size-8 rounded-lg" />
          <span className="font-heading text-lg font-semibold">Agosto ACQ</span>
        </Link>
        <NavLinks items={items} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-3 border-b border-border px-4 py-3 md:px-8">
          <div className="flex flex-col items-end text-sm leading-tight">
            <span className="font-medium">{user.fullName ?? user.email}</span>
            <span className="num text-xs text-muted-foreground uppercase">{roleLabel(user.role)}</span>
          </div>
          <form action={signOut}>
            <Button type="submit" variant="ghost" size="icon" aria-label="Sign out">
              <LogOut />
            </Button>
          </form>
        </header>
        <main className="flex-1 px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
