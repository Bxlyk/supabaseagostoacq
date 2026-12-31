"use client";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { NavMain } from "@/components/space/dashboard-shell-13/nav-main";
import { backOfficeNav, sidebarPromo } from "@/components/space/dashboard-shell-13/nav-data";
import { SiteHeader } from "@/components/space/dashboard-shell-13/site-header";
import type { ShellNotification, ShellUser } from "@/components/space/dashboard-shell-13/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BrandWordmark } from "@/components/brand-mark";
import { SkipLink } from "@/components/skip-link";
import { cn } from "@/lib/utils";

type AppSidebarProps = {
  user: ShellUser;
  notifications: ShellNotification[];
  unreadCount: number;
  children: React.ReactNode;
};

const AppSidebar = ({ user, notifications, unreadCount, children }: AppSidebarProps) => {
  const homeHref = user.role === "admin" ? "/admin" : "/staff";
  const promo = sidebarPromo(user.role);

  return (
    <SidebarProvider className="relative">
      <SkipLink />
      <Sidebar className="py-4 px-0 bg-background">
        <div className="flex h-full min-h-0 flex-col gap-6 bg-background">
          {/* ---------------- Header ---------------- */}
          <SidebarHeader className="py-0 px-4">
            <SidebarMenu>
              <SidebarMenuItem>
                <Link href={homeHref} className="relative flex min-h-11 w-full items-center overflow-visible pr-12 lg:block lg:h-[4.5rem] lg:overflow-hidden lg:pr-1" aria-label="Agosto ACQ home">
                  <BrandWordmark className="lg:hidden" />
                  <Image
                    src="/brand/agosto-acquisitions-wordmark.png"
                    alt="Agosto Acquisitions"
                    fill
                    sizes="220px"
                    className="hidden object-cover object-[center_48%] lg:block"
                    priority
                  />
                </Link>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          {/* ---------------- Content ---------------- */}
          <SidebarContent className="min-h-0 flex-1 overflow-hidden gap-0 px-0">
            <ScrollArea className="h-[calc(100svh-8.5rem)] min-h-0 border-b border-border lg:h-[calc(100vh-348px)]">
              <div className="px-4">
                <NavMain items={backOfficeNav(user.role)} />
              </div>
            </ScrollArea>
            {/* card */}
            <div className="hidden pt-4 px-4 lg:block">
              <Card className="rounded-3xl bg-ink/5 px-4 py-6 shadow-none ring-0">
                <CardContent className="p-0 flex flex-col gap-3 items-center">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Space CDN art */}
                  <img
                    src="https://images.shadcnspace.com/assets/backgrounds/download-img.png"
                    alt=""
                    width={74}
                    height={74}
                    className="h-20 w-20"
                  />
                  <div className="flex flex-col gap-4 items-center">
                    <div>
                      <p className="text-base font-semibold text-card-foreground text-center">{promo.title}</p>
                      <p className="text-sm font-regular text-muted-foreground text-center">{promo.subtitle}</p>
                    </div>
                    <Link
                      href={promo.href}
                      className={cn(
                        buttonVariants(),
                        "h-11 w-fit cursor-pointer rounded-full bg-ink px-4 py-2 font-medium text-white shadow-none hover:bg-ink/90",
                      )}
                    >
                      {promo.cta}
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </SidebarContent>
        </div>
      </Sidebar>

      {/* ---------------- Main ---------------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-50 flex items-center border-b bg-background px-4 py-3 lg:px-6">
          <SiteHeader user={user} notifications={notifications} unreadCount={unreadCount} />
        </header>
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">{children}</main>
      </div>
    </SidebarProvider>
  );
};

export default AppSidebar;
