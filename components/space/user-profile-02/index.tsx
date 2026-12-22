"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { User, Briefcase, Lock, Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ProfileSidebar from "@/components/space/user-profile-02/sidebar";
import ProfileTab from "@/components/space/user-profile-02/profile-tab";
import ExperienceTab from "@/components/space/user-profile-02/experience-tab";
import SecurityTab from "@/components/space/user-profile-02/security-tab";
import NotificationsTab from "@/components/space/user-profile-02/notifications-tab";

const tabs = [
  { id: "profile", label: "Profile", icon: User },
  { id: "experience", label: "Experience", icon: Briefcase },
  { id: "security", label: "Security", icon: Lock },
  { id: "notifications", label: "Notifications", icon: Bell },
];

const UserProfile = () => {
  const [activeTab, setActiveTab] = useState<string>(tabs[0].id);

  return (
    <div className="w-full bg-background py-12">
      <div className="w-full max-w-7xl mx-auto xl:px-16 lg:px-8 px-4 flex flex-col gap-6">
        <div className="flex items-center gap-6">
          <div className="flex flex-1 flex-col gap-1.5">
            <h1 className="text-2xl font-medium tracking-tight text-foreground md:text-3xl">
              Profile Management
            </h1>
            <p className="text-base text-muted-foreground">
              Manage your profile, work experience, and how employers can reach
              you.
            </p>
          </div>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <Button
              variant="outline"
              className="h-9 px-4 rounded-lg hover:bg-background/80 dark:border-border dark:bg-background dark:hover:bg-background/80 cursor-pointer"
            >
              Discard
            </Button>
            <Button className="h-9 px-4 rounded-lg cursor-pointer">
              Save changes
            </Button>
          </div>
        </div>

        <div className="flex w-full flex-col gap-6 lg:flex-row">
          <ProfileSidebar />

          <div className="w-full flex-1 min-w-0 self-start overflow-hidden rounded-xl border border-border bg-card">
            <Tabs
              value={activeTab}
              onValueChange={(value) => setActiveTab(value as string)}
              className="flex flex-col gap-0"
            >
              <div className="w-full overflow-x-auto scrollbar-none touch-pan-x border-b border-border">
                <TabsList
                  variant="line"
                  className="flex p-0 h-12! w-full min-w-full flex-nowrap justify-start rounded-none border-0 bg-transparent"
                >
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <TabsTrigger
                        key={tab.id}
                        value={tab.id}
                        className={cn(
                          "relative flex h-12 min-w-fit flex-1 cursor-pointer items-center justify-center whitespace-nowrap bg-transparent text-sm font-medium transition-colors px-4 outline-none",
                          "border-transparent shadow-none after:hidden",
                          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none z-20 rounded-t-md",
                          "data-active:bg-transparent data-active:shadow-none dark:data-active:border-transparent dark:data-active:bg-transparent",
                          isActive
                            ? "text-foreground font-semibold"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <span className="relative z-10 flex h-full items-center justify-center gap-2">
                          <Icon
                            className="relative z-10 size-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="relative z-10">{tab.label}</span>
                        </span>

                        {isActive && (
                          <motion.div
                            layoutId="user-profile-02-indicator"
                            className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground z-10"
                            initial={false}
                            transition={{
                              type: "spring",
                              stiffness: 400,
                              damping: 30,
                            }}
                          />
                        )}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </div>

              <TabsContent value="profile" className="mt-0">
                <ProfileTab />
              </TabsContent>
              <TabsContent value="experience" className="mt-0">
                <ExperienceTab />
              </TabsContent>
              <TabsContent value="security" className="mt-0">
                <SecurityTab />
              </TabsContent>
              <TabsContent value="notifications" className="mt-0">
                <NotificationsTab />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;
