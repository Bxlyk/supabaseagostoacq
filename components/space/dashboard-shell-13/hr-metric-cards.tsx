"use client";

import { CardContent } from "@/components/ui/card";
import { CountUp, useEntered } from "@/components/space/dashboard-shell-13/use-hr-animations";
import type { PipelineSplit } from "@/components/space/dashboard-shell-13/types";

function percentages(pipeline: PipelineSplit) {
    const parts = [pipeline.inReview, pipeline.interviewing, pipeline.offer, pipeline.hired];
    const total = parts.reduce((a, b) => a + b, 0);
    if (!total) return parts.map(() => 0);
    const raw = parts.map((p) => Math.round((p / total) * 100));
    // Keep the pills summing to 100 after rounding.
    const drift = 100 - raw.reduce((a, b) => a + b, 0);
    const largest = raw.indexOf(Math.max(...raw));
    raw[largest] += drift;
    return raw;
}

function SegmentPill({ type, value }: { type: string; value: number }) {
    const base = "flex items-center justify-center h-10 rounded-full text-sm font-semibold select-none";

    if (type === "solid-dark")
        return <div className={`${base} bg-foreground text-background`}><CountUp value={value} suffix="%" /></div>;

    if (type === "solid-rose")
        return <div className={`${base} bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400`}><CountUp value={value} suffix="%" /></div>;

    if (type === "striped")
        return (
            <div
                className={`${base} text-foreground border border-border overflow-hidden`}
                style={{
                    background:
                        "repeating-linear-gradient(-45deg, var(--muted) 0px, var(--muted) 5px, var(--background) 5px, var(--background) 12px)",
                }}
            >
                <CountUp value={value} suffix="%" />
            </div>
        );

    // outlined
    return <div className={`${base} border-2 border-border text-muted-foreground`}><CountUp value={value} suffix="%" /></div>;
}

// Pipeline split pills for applications on Agosto job orders, rendered inside the header card
export default function HRMetricCards({ pipeline }: { pipeline: PipelineSplit }) {
    const entered = useEntered();
    const [inReview, interviewing, offer, hired] = percentages(pipeline);
    const segments = [
        { label: `In review · ${pipeline.inReview}`, value: inReview, type: "solid-dark" },
        { label: `Interviewing · ${pipeline.interviewing}`, value: interviewing, type: "solid-rose" },
        { label: `Offer · ${pipeline.offer}`, value: offer, type: "striped" },
        { label: `Hired · ${pipeline.hired}`, value: hired, type: "outlined" },
    ];

    return (
        <CardContent className="py-5 px-6">
            <div className="min-w-0">
                <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-nowrap sm:gap-1">
                    {segments.map((s) => (
                        <div
                            key={s.label}
                            style={{ flexGrow: entered ? Math.max(s.value, 1) : 1, flexBasis: 0 }}
                            className="flex min-w-0 flex-col gap-1.5 sm:min-w-11 transition-[flex-grow] duration-1000 ease-out motion-reduce:transition-none"
                        >
                            <span className="px-1 text-xs leading-tight text-muted-foreground">{s.label}</span>
                            <SegmentPill type={s.type} value={s.value} />
                        </div>
                    ))}
                </div>
            </div>
        </CardContent>
    );
}
