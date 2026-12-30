"use client";

import Link from "next/link";
import { LogOut, Settings, Sparkles } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type ShellUser = {
  name: string;
  email: string;
  initials: string;
  subtitle: string;
  settingsHref: string | null;
  plansHref: string | null;
};

function UserMenuItems({ user }: { user: ShellUser }) {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col">
            <span className="truncate font-medium text-foreground">{user.name}</span>
            <span className="truncate text-xs">{user.email}</span>
          </div>
        </DropdownMenuLabel>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      {user.settingsHref && (
        <DropdownMenuItem className="cursor-pointer" render={<Link href={user.settingsHref} />}>
          <Settings />
          Settings
        </DropdownMenuItem>
      )}
      {user.plansHref && (
        <DropdownMenuItem className="cursor-pointer" render={<Link href={user.plansHref} />}>
          <Sparkles />
          Plans & coaching
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
      <DropdownMenuItem nativeButton className="cursor-pointer" render={<button type="submit" form="portal-sign-out" />}>
        <LogOut />
        Sign out
      </DropdownMenuItem>
    </>
  );
}

export function SidebarUserMenu({ user }: { user: ShellUser }) {
  return (
    <div className="flex items-center gap-3">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button type="button" aria-label="Account menu" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left hover:bg-sidebar-accent" />
          }
        >
          <Avatar className="size-9">
            <AvatarFallback>{user.initials}</AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{user.subtitle}</span>
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <UserMenuItems user={user} />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function HeaderUserMenu({ user }: { user: ShellUser }) {
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-11 rounded-full lg:size-10" aria-label="Account menu" />}>
          <Avatar className="size-9">
            <AvatarFallback>{user.initials}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <UserMenuItems user={user} />
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
