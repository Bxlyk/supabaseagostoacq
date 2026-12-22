"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Lock, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SeekerSettingsSidebar } from "@/components/space/seeker-settings/sidebar";
import { SeekerProfileForm } from "@/components/space/seeker-settings/profile-form";
import { SeekerSecurityForm } from "@/components/space/seeker-settings/security-form";
import type { SeekerSettingsData } from "@/components/space/seeker-settings/types";

const tabs = [
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Security", icon: Lock },
] as const;

type TabId = (typeof tabs)[number]["id"];

/** Seeker Settings: Space user-profile-02 layout with user-profile-01 sections, wired to Supabase. */
export function SeekerSettings({ data }: { data: SeekerSettingsData }) {
  const [activeTab, setActiveTab] = useState<TabId>("profile");

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-medium tracking-tight text-foreground md:text-3xl">Settings</h1>
        <p className="text-base text-muted-foreground">
          Manage your profile and what you&apos;re looking for. Employers only ever see your candidate code.
        </p>
      </div>

      <div className="flex w-full flex-col gap-6 lg:flex-row">
        <SeekerSettingsSidebar data={data} />

        <div className="w-full min-w-0 flex-1 self-start overflow-hidden rounded-xl border border-border bg-card">
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as TabId)} className="flex flex-col gap-0">
            <div className="scrollbar-none w-full touch-pan-x overflow-x-auto border-b border-border">
              <TabsList
                variant="line"
                className="flex h-12! w-full min-w-full flex-nowrap justify-start rounded-none border-0 bg-transparent p-0"
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <TabsTrigger
                      key={tab.id}
                      value={tab.id}
                      className={cn(
                        "relative flex h-12 min-w-fit flex-1 cursor-pointer items-center justify-center bg-transparent px-4 text-sm font-medium whitespace-nowrap outline-none transition-colors",
                        "border-transparent shadow-none after:hidden",
                        "z-20 rounded-t-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none",
                        "data-active:bg-transparent data-active:shadow-none dark:data-active:border-transparent dark:data-active:bg-transparent",
                        isActive ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span className="relative z-10 flex h-full items-center justify-center gap-2">
                        <Icon className="relative z-10 size-4 shrink-0" aria-hidden="true" />
                        <span className="relative z-10">{tab.label}</span>
                      </span>
                      {isActive && (
                        <motion.div
                          layoutId="seeker-settings-indicator"
                          className="absolute inset-x-0 bottom-0 z-10 h-0.5 bg-foreground"
                          initial={false}
                          transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        />
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </div>

            <TabsContent value="profile" className="mt-0">
              <SeekerProfileForm data={data} />
            </TabsContent>
            <TabsContent value="security" className="mt-0">
              <SeekerSecurityForm email={data.email} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
