"use client";

import { Building2, BriefcaseBusiness, Factory, Landmark, Store } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CountUp, useEntered } from "@/components/space/dashboard-shell-13/use-hr-animations";
import type { ClientFill } from "@/components/space/dashboard-shell-13/types";

const ICONS = [Building2, Store, Factory, Landmark, BriefcaseBusiness];

function MiniRing({ value, delay }: { value: number; delay: number }) {
    const entered = useEntered();
    const r = 15;
    const c = 2 * Math.PI * r;
    return (
        <div className="relative flex size-10 items-center justify-center">
            <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="20" cy="20" r={r} fill="none" strokeWidth={3} className="stroke-muted" />
                <circle
                    cx="20"
                    cy="20"
                    r={r}
                    fill="none"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray={`${entered ? (value / 100) * c : 0} ${c}`}
                    className="stroke-foreground transition-[stroke-dasharray] duration-1000 ease-out motion-reduce:transition-none"
                    style={{ transitionDelay: `${delay}ms` }}
                />
            </svg>
            <span className="text-[10px] font-medium text-foreground"><CountUp value={value} suffix="%" delay={delay} /></span>
        </div>
    );
}

// Employers with open roles; the ring is how many of their openings are filled
export default function Departments({ clients }: { clients: ClientFill[] }) {
    return (
        <Card className="flex h-full flex-col gap-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <p className="text-base font-medium text-foreground">Clients hiring</p>
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                        {clients.length}
                    </span>
                </div>
            </div>

            <div className="flex flex-col">
                {clients.length === 0 && (
                    <p className="py-6 text-center text-sm text-muted-foreground">No open job orders</p>
                )}
                {clients.map((d, i) => {
                    const Icon = ICONS[i % ICONS.length];
                    return (
                    <div key={d.clientId} className="flex items-center gap-3 border-b border-border py-2.5 last:border-b-0">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                            <Icon size={16} className="text-foreground" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="wrap-break-word text-sm font-medium text-foreground">{d.company}</p>
                            <p className="text-xs text-muted-foreground"><CountUp value={d.openRoles} delay={i * 100} /> open {d.openRoles === 1 ? "role" : "roles"}</p>
                        </div>
                        <MiniRing value={d.fillRate} delay={i * 100} />
                    </div>
                    );
                })}
            </div>
        </Card>
    );
}
