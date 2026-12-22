"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { User, Briefcase, Lock, Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ProfileTab from "@/components/space/user-profile-01/profile-tab";
import ExperienceTab from "@/components/space/user-profile-01/experience-tab";
import SecurityTab from "@/components/space/user-profile-01/security-tab";
import NotificationsTab from "@/components/space/user-profile-01/notifications-tab";

const tabs = [
  { id: "profile", label: "Profile", icon: User },
  { id: "experience", label: "Experience", icon: Briefcase },
  { id: "security", label: "Security", icon: Lock },
  { id: "notifications", label: "Notifications", icon: Bell },
];

const UserProfile = () => {
  const [activeTab, setActiveTab] = useState<string>(tabs[0].id);

  return (
    <div className="w-full bg-background px-4 py-12 md:px-10 lg:px-20">
      <div className="w-full max-w-239 mx-auto flex flex-col gap-6">
        <div className="flex items-center gap-6">
          <div className="flex flex-1 flex-col gap-1.5">
            <h1 className="text-2xl font-medium tracking-tight text-foreground md:text-3xl">
              Account settings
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

        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as string)}
        >
          <ScrollArea className="w-full">
            <TabsList
              variant="line"
              className="flex h-auto w-max min-w-full flex-nowrap justify-start gap-2 rounded-none border-b border-border bg-transparent p-0"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className={cn(
                      "relative mb-2 flex h-10 flex-none cursor-pointer items-center justify-center whitespace-nowrap bg-transparent text-sm font-medium outline-none transition-colors",
                      "border-transparent shadow-none after:hidden",
                      "data-active:bg-transparent data-active:shadow-none dark:data-active:border-transparent dark:data-active:bg-transparent",
                      isActive
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className="relative z-10 flex h-full items-center gap-2 rounded-md px-4">
                      <Icon className="relative z-10 size-4" />
                      <span className="relative z-10">{tab.label}</span>
                    </span>

                    {isActive && (
                      <motion.div
                        layoutId="user-profile-01-indicator"
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground"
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
          </ScrollArea>

          <TabsContent value="profile" className="mt-6">
            <ProfileTab />
          </TabsContent>
          <TabsContent value="experience" className="mt-6">
            <ExperienceTab />
          </TabsContent>
          <TabsContent value="security" className="mt-6">
            <SecurityTab />
          </TabsContent>
          <TabsContent value="notifications" className="mt-6">
            <NotificationsTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default UserProfile;
