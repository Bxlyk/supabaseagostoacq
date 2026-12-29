"use client";

import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    ArrowRight,
    ArrowUpRight,
    Globe,
    Layers,
    Sparkles,
} from "lucide-react";
import { motion, useInView } from "motion/react";
import RippleGrid from "@/components/shadcn-space/pages/careers-01/hero/ripple-grid";

const teamAvatars = [
    {
        name: "Leo Anderson",
        src: "https://images.shadcnspace.com/assets/pages/about-us/about-us-01-team-01.webp",
    },
    {
        name: "Amelia Brooks",
        src: "https://images.shadcnspace.com/assets/pages/about-us/about-us-01-team-02.webp",
    },
    {
        name: "Wyatt Sullivan",
        src: "https://images.shadcnspace.com/assets/pages/about-us/about-us-01-team-03.webp",
    },
    {
        name: "Masoni Hayes",
        src: "https://images.shadcnspace.com/assets/pages/about-us/about-us-01-team-04.webp",
    },
];

const featuredRoles = [
    {
        title: "Senior Frontend Engineer",
        team: "Engineering",
        meta: "Remote • $150k - $185k",
    },
    {
        title: "Staff Product Designer",
        team: "Design",
        meta: "Remote • $145k - $180k",
    },
    {
        title: "Design Engineer",
        team: "Design",
        meta: "Remote • $135k - $165k",
    },
];

const HeroSection = () => {
    const [isDark, setIsDark] = useState(false);

    useEffect(() => {
        const root = document.documentElement;
        const syncTheme = () => setIsDark(root.classList.contains("dark"));
        syncTheme();
        const observer = new MutationObserver(syncTheme);
        observer.observe(root, { attributes: true, attributeFilter: ["class"] });
        return () => observer.disconnect();
    }, []);

    const sectionRef = useRef<HTMLElement>(null);
    const isInView = useInView(sectionRef, { once: true, amount: 0.1 });

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1,
                delayChildren: 0.1,
            },
        },
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 18 },
        visible: {
            opacity: 1,
            y: 0,
            transition: {
                duration: 0.65,
                ease: [0.21, 0.47, 0.32, 0.98] as const,
            },
        },
    };

    return (
        <section
            ref={sectionRef}
            className="relative isolate overflow-hidden py-10 md:py-16 lg:py-20 border-b border-border/60"
        >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
                <RippleGrid
                    lightMode={!isDark}
                    color={isDark ? "#ffffff" : "#64748b"}
                    opacity={0.4}
                />
            </div>
            <motion.div
                initial="hidden"
                animate={isInView ? "visible" : "hidden"}
                variants={containerVariants}
                className="max-w-7xl mx-auto xl:px-16 lg:px-8 px-4 w-full"
            >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                    <div className="lg:col-span-7 flex flex-col items-start gap-6">
                        <motion.div variants={itemVariants}>
                            <Badge
                                variant="outline"
                                className="px-3 py-1.5 h-auto text-sm font-normal gap-2 rounded-full bg-background"
                            >
                                <span className="relative flex size-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                                    <span className="relative inline-flex rounded-full size-2 bg-emerald-500" />
                                </span>
                                Hiring across 4 teams
                            </Badge>
                        </motion.div>

                        <motion.h1
                            variants={{
                                hidden: { opacity: 1 },
                                visible: {
                                    opacity: 1,
                                    transition: { staggerChildren: 0.01 },
                                },
                            }}
                            aria-label="Craft the UI tools developers reach for every day."
                            className="text-4xl sm:text-5xl lg:text-6xl font-medium text-foreground tracking-tight leading-[1.08]"
                        >
                            {"Craft the UI tools developers reach for every day."
                                .split("")
                                .map((char, index) => (
                                    <motion.span
                                        key={index}
                                        aria-hidden="true"
                                        variants={{
                                            hidden: { opacity: 0 },
                                            visible: { opacity: 1, transition: { duration: 0.2 } },
                                        }}
                                    >
                                        {char}
                                    </motion.span>
                                ))}
                        </motion.h1>

                        <motion.p
                            variants={itemVariants}
                            className="text-base md:text-lg font-normal text-muted-foreground max-w-xl leading-relaxed"
                        >
                            We are a remote-first team of engineers and designers building high-craft component systems, templates, and developer workflows with zero bloat.
                        </motion.p>

                        <motion.div
                            variants={itemVariants}
                            className="flex flex-wrap items-center gap-3 pt-1"
                        >
                            <Button
                                nativeButton={false}
                                render={<a href="#open-positions" />}
                                className="h-11 px-6 rounded-lg hover:bg-primary/90 group cursor-pointer"
                            >
                                Explore 6 Open Roles
                                <ArrowRight className="size-4 group-hover:translate-x-0.5 transition-transform duration-200" />
                            </Button>
                        </motion.div>

                        <motion.div
                            variants={itemVariants}
                            className="flex flex-wrap items-center gap-4 pt-3"
                        >
                            <div className="flex -space-x-2.5">
                                {teamAvatars.map((avatar) => (
                                    <img
                                        key={avatar.name}
                                        src={avatar.src}
                                        alt={avatar.name}
                                        width={36}
                                        height={36}
                                        className="size-9 rounded-full object-cover object-top ring-2 ring-background"
                                    />
                                ))}
                            </div>
                            <div className="text-sm text-muted-foreground">
                                <span className="font-medium text-foreground">
                                    45+ builders
                                </span>{" "}
                                across 14 countries • 100% Remote
                            </div>
                        </motion.div>
                    </div>

                    <motion.div
                        variants={itemVariants}
                        className="lg:col-span-5 flex flex-col gap-4"
                    >
                        <Card className="bg-card rounded-2xl py-0">
                            <CardContent className="p-5 sm:p-6 space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-base font-medium text-foreground">
                                        <Sparkles className="size-4 text-muted-foreground" />
                                        Featured Openings
                                    </div>
                                    <a
                                        href="#open-positions"
                                        className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1"
                                    >
                                        See all
                                        <ArrowRight className="size-3" />
                                    </a>
                                </div>

                                <div className="divide-y divide-border">
                                    {featuredRoles.map((role) => (
                                        <a
                                            key={role.title}
                                            href="#open-positions"
                                            className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 group"
                                        >
                                            <div className="space-y-1 min-w-0">
                                                <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                                                    {role.title}
                                                </p>
                                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                    <Badge
                                                        variant="secondary"
                                                        className="px-2 py-0 h-5 text-[11px] font-normal"
                                                    >
                                                        {role.team}
                                                    </Badge>
                                                    <span className="truncate">{role.meta}</span>
                                                </div>
                                            </div>
                                            <div className="size-8 rounded-lg border border-border flex items-center justify-center shrink-0 text-muted-foreground group-hover:text-foreground group-hover:bg-muted transition-colors">
                                                <ArrowUpRight className="size-4" />
                                            </div>
                                        </a>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        <div className="grid grid-cols-2 gap-4">
                            <Card className="bg-muted/60 rounded-2xl py-0">
                                <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
                                    <div className="size-9 rounded-lg bg-background border border-border flex items-center justify-center text-foreground">
                                        <Globe className="size-4" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-medium text-foreground tracking-tight">
                                            Async-First
                                        </p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Deep work blocks with minimal meetings
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-primary text-primary-foreground rounded-2xl py-0">
                                <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
                                    <div className="size-9 rounded-lg bg-primary-foreground/10 flex items-center justify-center text-primary-foreground">
                                        <Layers className="size-4" />
                                    </div>
                                    <div>
                                        <p className="text-2xl font-medium tracking-tight">
                                            96% Retention
                                        </p>
                                        <p className="text-xs text-primary-foreground/80 mt-1">
                                            High ownership & transparent equity
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </motion.div>
                </div>
            </motion.div>
        </section>
    );
};

export default HeroSection;
