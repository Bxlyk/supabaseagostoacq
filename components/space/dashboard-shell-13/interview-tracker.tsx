"use client";

import { useEffect, useState } from "react";
import { Phone, UserRoundSearch, Users, Video, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { InterviewItem } from "@/components/space/dashboard-shell-13/types";

const FORMAT_ICONS: Record<string, LucideIcon> = { video: UserRoundSearch, phone: Phone, onsite: Users };

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function range(item: InterviewItem) {
    const start = new Date(item.scheduledAt);
    const end = new Date(start.getTime() + item.durationMinutes * 60_000);
    return `${timeFmt.format(start)} – ${timeFmt.format(end)}`;
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function InterviewTracker({ interviews }: { interviews: InterviewItem[] }) {
    // Live countdown to the next interview; the clock starts after mount so server and client markup match
    const [now, setNow] = useState<number | null>(null);

    useEffect(() => {
        const tick = () => setNow(Date.now());
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, []);

    const next = now === null ? undefined : interviews.find((i) => Date.parse(i.scheduledAt) > now);
    const queue = interviews.filter((i) => i.id !== next?.id);
    const seconds = next && now !== null ? Math.max(Math.floor((Date.parse(next.scheduledAt) - now) / 1000), 0) : 0;

    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;

    return (
        <Card className="flex h-full flex-col gap-4 rounded-3xl p-5">
            <div className="flex items-center justify-between">
                <p className="text-base font-medium text-foreground">Interviews today</p>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-(--hr-accent) p-4 text-zinc-900">
                <div className="min-w-0">
                    <p className="wrap-break-word text-xs text-zinc-600">
                        {next
                            ? `Next · ${next.title} · ${next.candidate}`
                            : !interviews.length
                              ? "Nothing scheduled today"
                              : now === null
                                ? "Next interview"
                                : "No more interviews today"}
                    </p>
                    <p className="text-3xl font-medium tracking-tight">
                        {pad(h)}:{pad(m)}:{pad(s)}
                    </p>
                </div>
                {next?.link && /^https?:\/\//.test(next.link) && (
                    <a
                        href={next.link}
                        target="_blank"
                        rel="noreferrer"
                        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-zinc-900 text-white transition-opacity hover:opacity-90"
                        aria-label="Join call"
                    >
                        <Video size={18} />
                    </a>
                )}
            </div>

            <div className="flex flex-col">
                {queue.map((q, i) => {
                    const Icon = FORMAT_ICONS[q.format] ?? UserRoundSearch;
                    return (
                    <div
                        key={q.id}
                        className="flex items-center gap-3 border-b border-border py-2.5 last:border-b-0"
                        style={{ opacity: i === queue.length - 1 ? 0.45 : 1 }}
                    >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                            <Icon size={16} className="text-foreground" />
                        </span>
                        <div className="min-w-0">
                            <p className="wrap-break-word text-sm font-medium text-foreground">{q.title} · {q.candidate}</p>
                            <p className="text-xs text-muted-foreground">{range(q)}</p>
                        </div>
                    </div>
                    );
                })}
            </div>
        </Card>
    );
}
