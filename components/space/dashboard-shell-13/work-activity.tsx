"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CountUp, useEntered } from "@/components/space/dashboard-shell-13/use-hr-animations";

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hours = ["2pm", "1pm", "12pm", "11am", "10am", "9am", "8am"];

// Busyness level per hour (rows, top = 2pm) and weekday (columns): 0 none → 3 peak, relative to the busiest slot
function toLevels(counts: number[][]) {
    const max = Math.max(0, ...counts.flat());
    return counts.map((row) =>
        row.map((n) => {
            if (!n || !max) return 0;
            const share = n / max;
            if (share > 0.75) return 3;
            if (share > 0.5) return 2;
            return 1;
        })
    );
}

const hatch = (strength: number) => ({
    background: `repeating-linear-gradient(-45deg, color-mix(in srgb, var(--foreground) ${strength}%, transparent) 0 1.5px, transparent 1.5px 5px)`,
});

const levels = [
    { label: "None", className: "bg-muted/40", style: hatch(12) },
    { label: "Some", className: "bg-muted", style: hatch(22) },
    { label: "Busy", className: "bg-muted-foreground/40" },
    { label: "Peak", className: "bg-(--hr-accent)" },
];

export default function WorkActivity({ counts, total }: { counts: number[][]; total: number }) {
    const occupancy = toLevels(counts);
    const [hovered, setHovered] = useState<{ row: number; col: number } | null>(null);
    const entered = useEntered();

    return (
        <Card className="flex h-full flex-col gap-5 rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <p className="text-base font-medium text-foreground">Chat activity</p>
                    <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground"><CountUp value={total} suffix=" msgs · 4 wk" /></span>
                </div>
                <CalendarDays size={18} className="text-muted-foreground" />
            </div>

            <div className="flex flex-wrap gap-x-3 gap-y-1">
                {levels.map((l) => (
                    <span key={l.label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className={cn("size-3 rounded-[4px]", l.className)} style={l.style} />
                        {l.label}
                    </span>
                ))}
            </div>

            {/* Heatmap */}
            <div className="flex flex-col gap-1.5" onMouseLeave={() => setHovered(null)}>
                {occupancy.map((row, r) => (
                    <div key={hours[r]} className="flex items-center gap-1.5">
                        <span className="w-8 shrink-0 text-[11px] text-muted-foreground">{hours[r]}</span>
                        {row.map((level, c) => (
                            <span
                                key={c}
                                title={`${days[c]} ${hours[r]}: ${counts[r]?.[c] ?? 0} messages`}
                                onMouseEnter={() => setHovered({ row: r, col: c })}
                                className={cn(
                                    "aspect-square flex-1 rounded-md transition-[opacity,scale] duration-500 ease-out motion-reduce:transition-none",
                                    levels[level].className,
                                    !entered && "scale-50 opacity-0",
                                    hovered?.row === r && hovered?.col === c && "scale-110 ring-2 ring-foreground/30"
                                )}
                                // Diagonal wave: left to right, bottom row first
                                style={{
                                    ...levels[level].style,
                                    transitionDelay: hovered ? "0ms" : `${c * 70 + (occupancy.length - 1 - r) * 40}ms`,
                                }}
                            />
                        ))}
                    </div>
                ))}
                <div className="flex gap-1.5 pl-[38px]">
                    {days.map((d) => (
                        <span key={d} className="flex-1 text-center text-[11px] text-muted-foreground">{d}</span>
                    ))}
                </div>
            </div>
        </Card>
    );
}
