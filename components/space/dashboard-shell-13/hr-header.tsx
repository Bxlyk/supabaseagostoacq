"use client";

import { useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import HRMetricCards from "@/components/space/dashboard-shell-13/hr-metric-cards";
import { CountUp } from "@/components/space/dashboard-shell-13/use-hr-animations";
import type { PipelineSplit } from "@/components/space/dashboard-shell-13/types";

type HRHeaderProps = {
    firstName: string;
    seekers: number;
    hiresThisMonth: number;
    openRoles: number;
    pipeline: PipelineSplit;
};


const subscribeToNothing = () => () => {};

const getGreeting = (hour: number) => {
    if (hour >= 5 && hour < 12) return "Good Morning";
    if (hour >= 12 && hour < 17) return "Good Afternoon";
    if (hour >= 17 && hour < 21) return "Good Evening";
    return "Good Night";
};

export default function HRHeader({ firstName, seekers, hiresThisMonth, openRoles, pipeline }: HRHeaderProps) {
    const stats = [
        { value: seekers, label: "Job seekers" },
        { value: hiresThisMonth, label: "Hires this month" },
        { value: openRoles, label: "Open roles" },
    ];

    // Resolved on the client after mount so the server render never mismatches the visitor's clock
    const hour = useSyncExternalStore(subscribeToNothing, () => new Date().getHours(), () => null);

    const greeting = hour === null ? "Welcome back" : getGreeting(hour);
    const isDay = hour === null || (hour >= 5 && hour < 17);

    return (
        <Card className="h-full gap-0 overflow-hidden rounded-3xl">
            {/* Welcome section */}
            <CardContent className="relative flex-1 px-5 py-6 lg:pt-0 lg:min-h-[230px] flex items-center">
                <div className="grid grid-cols-12 w-full">
                    <div className="lg:col-span-7 col-span-12">
                        <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                                <h2 className="font-heading text-xl font-medium text-foreground">
                                    {greeting}, {firstName}
                                </h2>
                                <span className="flex items-center">
                                    {isDay ? <Sun size={22} /> : <Moon size={22} />}
                                </span>
                            </div>
                            <p className="text-sm font-normal text-muted-foreground max-w-72">
                                Track candidates, job orders and hires across every employer.
                            </p>
                        </div>

                        {/* Headline workforce stats */}
                        <div className="mt-6 grid grid-cols-3 gap-3 sm:flex sm:items-center sm:gap-8">
                            {stats.map((s, i) => (
                                <div key={s.label} className="flex items-center gap-6 sm:gap-8">
                                    {i > 0 && <div className="hidden h-10 w-px shrink-0 bg-border sm:block" />}
                                    <div className="min-w-0">
                                        <p className="num text-2xl font-medium tracking-tight text-foreground leading-tight sm:text-3xl"><CountUp value={s.value} delay={i * 120} /></p>
                                        <p className="text-xs text-muted-foreground wrap-break-word">{s.label}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* eslint-disable-next-line @next/next/no-img-element -- Space CDN art */}
                <img
                    src="https://images.shadcnspace.com/assets/shadcn-dashboard/dashboard-shell/HR.png"
                    alt=""
                    className="absolute bottom-0 end-8 lg:block hidden h-[220px] w-auto object-contain object-bottom"
                />
            </CardContent>

            {/* Divider */}
            <div className="border-t border-border" />

            {/* Metrics section */}
            <HRMetricCards pipeline={pipeline} />
        </Card>
    );
}
