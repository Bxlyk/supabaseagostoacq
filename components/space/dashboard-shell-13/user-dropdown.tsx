"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BarChart3, BriefcaseBusiness, Handshake, House, LogOut, Settings, type LucideIcon } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { initialsOf } from "@/components/space/dashboard-shell-13/initials";
import type { BackOfficeRole, ShellUser } from "@/components/space/dashboard-shell-13/types";

type Props = {
  trigger: ReactNode;
  user: ShellUser;
  defaultOpen?: boolean;
  align?: "start" | "center" | "end";
};

type MenuItem = {
  label: string;
  icon: LucideIcon;
  href: string;
};

function workItems(role: BackOfficeRole): MenuItem[] {
  switch (role) {
    case "staff":
      return [{ label: "Overview", icon: BarChart3, href: "/staff" }];
    case "admin":
      return [
        { label: "Overview", icon: BarChart3, href: "/admin" },
        { label: "Staff view", icon: BriefcaseBusiness, href: "/staff" },
        { label: "Mark as hired", icon: Handshake, href: "/admin/hires" },
      ];
    default: {
      const unreachable: never = role;
      return unreachable;
    }
  }
}

const SITE_ITEMS: MenuItem[] = [
  { label: "Settings", icon: Settings, href: "/staff/settings" },
  { label: "Public site", icon: House, href: "/" },
];

const itemClass =
  "p-2 text-sm font-medium text-popover-foreground cursor-pointer gap-2";

const UserDropdown = ({ trigger, user, defaultOpen, align = "end" }: Props) => {
  return (
    <div className="flex items-center justify-center">
      <DropdownMenu defaultOpen={defaultOpen}>
        <DropdownMenuTrigger aria-label="Account menu">{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent
          align={align}
          className="w-3xs rounded-2xl data-open:slide-in-from-bottom-20! data-closed:slide-out-to-bottom-20 data-open:fade-in-0 data-closed:fade-out-0 data-closed:zoom-out-100 duration-400"
        >
          {/* User Info */}
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex items-center gap-3 px-4 py-3">
              <div className="relative">
                <Avatar className="data-[size=lg]:size-8">
                  {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.fullName} />}
                  <AvatarFallback>{initialsOf(user.fullName || user.email)}</AvatarFallback>
                </Avatar>
                <span className="ring-card absolute right-0 bottom-0 size-2 rounded-full bg-green-600 ring-2" />
              </div>

              <div className="flex min-w-0 flex-col">
                <span className="text-popover-foreground truncate text-sm font-medium">
                  {user.fullName || user.email}
                </span>
                <span className="text-muted-foreground truncate text-sm">{user.email}</span>
              </div>
            </DropdownMenuLabel>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {/* Main Links */}
          <DropdownMenuGroup>
            {workItems(user.role).map(({ label, icon: Icon, href }) => (
              <DropdownMenuItem key={label} className={itemClass} render={<Link href={href} />}>
                <Icon size={20} />
                <span>{label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            {SITE_ITEMS.map(({ label, icon: Icon, href }) => (
              <DropdownMenuItem key={label} className={itemClass} render={<Link href={href} />}>
                <Icon size={20} />
                <span>{label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {/* Logout */}
          <DropdownMenuItem variant="destructive" className={itemClass} onClick={() => signOut()}>
            <LogOut size={20} />
            <span>Sign out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default UserDropdown;
