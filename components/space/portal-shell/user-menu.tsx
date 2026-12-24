"use client";

import Link from "next/link";
import { ChevronsUpDown, Gem, LogOut, Settings } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type ShellUser = {
  name: string;
  email: string;
  initials: string;
  /** Second line under the name, e.g. "Free plan · Seeker". */
  subtitle: string;
  settingsHref: string;
  plansHref?: string;
};

function Initials({ initials, className }: { initials: string; className?: string }) {
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full bg-[#dbe7f6] text-sm font-semibold text-ink", className)}>
      {initials}
    </span>
  );
}

function MenuItems({ user }: { user: ShellUser }) {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel className="p-0 font-normal">
          <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
            <Initials initials={user.initials} className="size-8" />
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium text-foreground">{user.name}</span>
              <span className="truncate text-xs">{user.email}</span>
            </div>
          </div>
        </DropdownMenuLabel>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        {user.plansHref && (
          <DropdownMenuItem className="cursor-pointer" render={<Link href={user.plansHref} />}>
            <Gem />
            Plans & coaching
          </DropdownMenuItem>
        )}
        <DropdownMenuItem className="cursor-pointer" render={<Link href={user.settingsHref} />}>
          <Settings />
          Settings
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem className="cursor-pointer" onClick={() => signOut()}>
        <LogOut />
        Sign out
      </DropdownMenuItem>
    </>
  );
}

/** Sidebar footer row, promoted from Space `sidebar-05` `NavUser`. */
export function SidebarUserMenu({ user }: { user: ShellUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-sidebar-accent/60 data-popup-open:bg-sidebar-accent"
        aria-label="Account menu"
      >
        <Initials initials={user.initials} />
        <span className="grid min-w-0 flex-1 leading-tight">
          <span className="truncate text-sm font-medium">{user.name}</span>
          <span className="truncate text-xs text-muted-foreground">{user.subtitle}</span>
        </span>
        <ChevronsUpDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56 rounded-xl" side="right" align="end" sideOffset={8}>
        <MenuItems user={user} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Phone header avatar with the same menu. */
export function HeaderUserMenu({ user }: { user: ShellUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="cursor-pointer rounded-full" aria-label="Account menu">
        <Initials initials={user.initials} className="size-11 text-base" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-56 rounded-xl" align="end" sideOffset={8}>
        <MenuItems user={user} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
