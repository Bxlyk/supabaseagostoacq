"use client";

import { useId, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** `user-profile-02` identity panel, reused for candidate review. */
export function CandidateCard({
  code,
  role,
  subtitle,
  badge = "Anonymous",
  avatar,
  children,
  footer,
}: {
  code: string;
  role: string;
  subtitle: string;
  badge?: string;
  avatar?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="w-full shrink-0 lg:w-92">
        <div className="overflow-hidden rounded-3xl border border-border bg-card lg:sticky lg:top-6">
        <div className="relative h-24 w-full bg-linear-to-r from-teal-400 via-sky-400 to-blue-500">
          <div className="absolute top-4 right-4 flex items-center gap-1.5">
            <Badge className="h-7 gap-1.5 rounded-full bg-background px-3 py-1 text-foreground">
              <ShieldCheck className="size-4" />
              {badge}
            </Badge>
          </div>
        </div>
        <div className="relative flex flex-col gap-5 px-5 pt-13 pb-5">
          <div className="absolute -top-11 left-5 flex size-22 items-center justify-center overflow-hidden rounded-full border-[3px] border-background bg-muted">
            {avatar ?? <UserRound className="size-9 text-muted-foreground" />}
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="num text-2xl font-medium tracking-tight text-foreground">{code}</h2>
              <Badge className="h-6 rounded-full bg-blue-500/10 px-3 text-sm text-blue-600">{role}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </div>
        {footer && (
          <>
            <div className="border-t border-border" />
            <div className="flex flex-col gap-2 p-5">{footer}</div>
          </>
        )}
      </div>
    </div>
  );
}

export function SkillChips({ label, items, tone = "match" }: { label: string; items: string[] | null; tone?: "match" | "gap" }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      {items && items.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <Badge
              key={item}
              variant="outline"
              className={cn(
                "h-auto rounded-lg px-3 py-1.5 text-sm font-normal",
                tone === "match" ? "border-border bg-muted text-foreground" : "border-dashed border-chart-3/60 bg-chart-3/5 text-foreground",
              )}
            >
              {item}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">None listed.</p>
      )}
    </div>
  );
}

export function CandidateTabs({ tabs }: { tabs: { id: string; label: string; icon: LucideIcon; content: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0].id);
  const uid = useId();
  return (
    <div className="w-full min-w-0 flex-1 self-start overflow-hidden rounded-xl border border-border bg-card">
      <Tabs value={active} onValueChange={(v) => setActive(String(v))} className="flex flex-col gap-0">
        <div className="w-full touch-pan-x overflow-x-auto border-b border-border scrollbar-none">
          <TabsList variant="line" className="flex h-12! w-full min-w-full flex-nowrap justify-start rounded-none border-0 bg-transparent p-0">
            {tabs.map((tab) => {
              const isActive = active === tab.id;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className={cn(
                    "relative flex h-12 min-w-fit flex-1 cursor-pointer items-center justify-center bg-transparent px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none",
                    "border-transparent shadow-none after:hidden",
                    "z-20 rounded-t-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none",
                    "data-active:bg-transparent data-active:shadow-none",
                    isActive ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="relative z-10 flex h-full items-center justify-center gap-2">
                    <tab.icon className="relative z-10 size-4 shrink-0" aria-hidden="true" />
                    <span className="relative z-10">{tab.label}</span>
                  </span>
                  {isActive && (
                    <motion.div layoutId={`${uid}-indicator`} className="absolute inset-x-0 bottom-0 z-10 h-0.5 bg-foreground" initial={false} transition={{ type: "spring", stiffness: 400, damping: 30 }} />
                  )}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>
        {tabs.map((tab) => (
          <TabsContent key={tab.id} value={tab.id} keepMounted className="mt-0">
            {tab.content}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
