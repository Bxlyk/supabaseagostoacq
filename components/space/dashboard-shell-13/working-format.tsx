"use client";

import { Card } from "@/components/ui/card";
import { CountUp, useEntered } from "@/components/space/dashboard-shell-13/use-hr-animations";
import type { JobTypeSplit } from "@/components/space/dashboard-shell-13/types";

type Format = { label: string; value: number; radius: number; color: string };

function formatsFor(split: JobTypeSplit): Format[] {
    const total = split.fullTime + split.tempContract + split.other;
    const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
    return [
        { label: "Full-time", value: pct(split.fullTime), radius: 78, color: "var(--primary)" },
        { label: "Temp & contract", value: pct(split.tempContract), radius: 60, color: "color-mix(in srgb, var(--primary) 55%, transparent)" },
        { label: "Part-time", value: pct(split.other), radius: 42, color: "var(--hr-accent-strong)" },
    ];
}

// Three concentric arcs, each starting at 12 o'clock
function Rings({ formats }: { formats: Format[] }) {
    const entered = useEntered();

    return (
        <svg viewBox="0 0 180 180" className="size-44" aria-hidden>
            {formats.map((f, i) => {
                const circumference = 2 * Math.PI * f.radius;
                return (
                    <g key={f.label} transform="rotate(-90 90 90)">
                        <circle cx="90" cy="90" r={f.radius} fill="none" strokeWidth={9} className="stroke-muted" />
                        <circle
                            cx="90"
                            cy="90"
                            r={f.radius}
                            fill="none"
                            stroke={f.color}
                            strokeWidth={9}
                            strokeLinecap="round"
                            strokeDasharray={`${entered ? (f.value / 100) * circumference : 0} ${circumference}`}
                            className="transition-[stroke-dasharray] duration-1000 ease-out motion-reduce:transition-none"
                            style={{ transitionDelay: `${i * 180}ms` }}
                        />
                    </g>
                );
            })}
        </svg>
    );
}

export default function WorkingFormat({ split }: { split: JobTypeSplit }) {
    const formats = formatsFor(split);
    return (
        <Card className="flex h-full flex-col gap-4 rounded-2xl p-5">
            <div className="flex items-center justify-between">
                <p className="text-base font-medium text-foreground">Job types</p>
            </div>

            <div className="relative flex flex-1 items-center justify-center">
                <Rings formats={formats} />
                <div className="absolute flex flex-col items-center">
                    <span className="text-2xl font-medium tracking-tight text-foreground"><CountUp value={split.openOrders} /></span>
                    <span className="text-xs text-muted-foreground">Open job orders</span>
                </div>
            </div>

            <div className="grid grid-cols-3">
                {formats.map((f, i) => (
                    <div key={f.label} className={["text-left", "text-center", "text-right"][i]}>
                        <p className={`flex items-center gap-1.5 text-sm font-medium text-foreground ${["justify-start", "justify-center", "justify-end"][i]}`}>
                            <span className="size-2 rounded-full" style={{ background: f.color }} />
                            <CountUp value={f.value} suffix="%" delay={i * 180} />
                        </p>
                        <p className="text-xs text-muted-foreground">{f.label}</p>
                    </div>
                ))}
            </div>
        </Card>
    );
}
