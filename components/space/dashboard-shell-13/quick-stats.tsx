"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CountUp, useEntered } from "@/components/space/dashboard-shell-13/use-hr-animations";
import { cn } from "@/lib/utils";
import { compactMoney, compactMoneyText } from "@/components/space/dashboard-shell-13/format";
import type { InvoiceRun } from "@/components/space/dashboard-shell-13/types";


// Stack of this month's invoices with a countdown badge to the next due date, drawn in the card's ink colour
function PayslipStack({ run }: { run: InvoiceRun }) {
    const ink = "#18181b";
    const entered = useEntered();
    const fade = "transition-all duration-700 ease-out motion-reduce:transition-none";

    return (
        <svg
            viewBox="0 0 220 130"
            className={cn("h-32 w-auto max-w-full", fade, entered ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0")}
            aria-hidden
        >
            {/* Back slips */}
            <g
                className={fade}
                style={{ transformOrigin: "110px 70px", transform: `rotate(${entered ? -12 : 0}deg)`, transitionDelay: "200ms" }}
            >
                <rect x="58" y="14" width="104" height="104" rx="10" fill="white" fillOpacity="0.45" stroke={ink} strokeOpacity="0.25" strokeWidth="1.5" />
            </g>
            <g
                className={fade}
                style={{ transformOrigin: "110px 70px", transform: `rotate(${entered ? 7 : 0}deg)`, transitionDelay: "200ms" }}
            >
                <rect x="58" y="14" width="104" height="104" rx="10" fill="white" fillOpacity="0.7" stroke={ink} strokeOpacity="0.35" strokeWidth="1.5" />
            </g>

            {/* Front slip: run summary */}
            <rect x="58" y="12" width="104" height="108" rx="10" fill="white" stroke={ink} strokeWidth="1.5" />
            <circle cx="76" cy="31" r="7" fill={ink} />
            <text x="89" y="30" fontSize="9" fontWeight="600" fill={ink}>{run.monthLabel} invoices</text>
            <text x="89" y="40" fontSize="7" fill={ink} fillOpacity="0.55">{run.invoiceCount} {run.invoiceCount === 1 ? "invoice" : "invoices"}</text>
            <line x1="70" y1="48" x2="150" y2="48" stroke={ink} strokeOpacity="0.15" strokeDasharray="3 3" />

            {[
                { y: 62, label: "Placement fees", value: compactMoneyText(run.placementFees) },
                { y: 74, label: "Timesheets", value: compactMoneyText(run.timesheets) },
                { y: 86, label: "Other", value: compactMoneyText(run.other) },
            ].map((row) => (
                <g key={row.label}>
                    <text x="70" y={row.y} fontSize="7" fill={ink} fillOpacity="0.55">{row.label}</text>
                    <text x="150" y={row.y} textAnchor="end" fontSize="7" fontWeight="600" fill={ink} fillOpacity="0.8">{row.value}</text>
                </g>
            ))}

            <line x1="70" y1="94" x2="150" y2="94" stroke={ink} strokeOpacity="0.15" />
            <text x="70" y="107" fontSize="7" fill={ink} fillOpacity="0.55">Total</text>
            <text x="150" y="108" textAnchor="end" fontSize="11" fontWeight="700" fill={ink}>{compactMoneyText(run.total)}</text>

            {/* Countdown to the next invoice due date */}
            {run.daysToNextDue !== null && (
            <g
                className={cn(fade, "duration-500")}
                style={{
                    transformOrigin: "160px 22px",
                    transform: `translate(160px, 22px) rotate(12deg) scale(${entered ? 1 : 0})`,
                    transitionDelay: "650ms",
                }}
            >
                <circle r="19" fill={ink} />
                <circle r="15" fill="none" stroke="white" strokeOpacity="0.35" strokeDasharray="2 2" />
                <text y="2" textAnchor="middle" fontSize="11" fontWeight="700" fill="white">{run.daysToNextDue}</text>
                <text y="10" textAnchor="middle" fontSize="5.5" fill="white" fillOpacity="0.7">DAYS</text>
            </g>
            )}

            {/* Coin */}
            <g transform="translate(46 100)">
                <circle r="13" fill="white" stroke={ink} strokeWidth="1.5" />
                <circle r="9" fill="none" stroke={ink} strokeOpacity="0.3" />
                <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill={ink}>$</text>
            </g>
        </svg>
    );
}

function PayrollRun({ run, reviewHref }: { run: InvoiceRun; reviewHref: string }) {
    const entered = useEntered();
    const segments = Math.max(run.invoiceCount, 1);

    return (
        <div className="flex flex-1 flex-col justify-between gap-6 rounded-3xl bg-(--hr-accent) p-5 text-zinc-900">
            <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-full bg-zinc-900 text-white">
                    <Wallet size={18} />
                </span>
                <Link
                    href={reviewHref}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
                >
                    Review
                    <ArrowRight size={15} />
                </Link>
            </div>

            <div className="flex flex-1 items-center justify-center">
                <PayslipStack run={run} />
            </div>

            <div className="flex flex-col gap-2">
                <p className="text-2xl font-medium tracking-tight">Invoice run · {run.monthLabel}</p>
                {/* One segment per invoice this month; filled once paid */}
                <div className="flex gap-1" aria-label={`${run.paidCount} of ${run.invoiceCount} invoices paid`}>
                    {Array.from({ length: segments }, (_, i) => (
                        <span
                            key={i}
                            className={cn(
                                "h-1.5 flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none",
                                entered && i < run.paidCount ? "bg-zinc-900" : "bg-zinc-900/15"
                            )}
                            style={{ transitionDelay: `${300 + i * 60}ms` }}
                        />
                    ))}
                </div>
                <p className="text-sm text-zinc-700">
                    {run.paidCount} of {run.invoiceCount} invoices paid
                    {run.overdueCount > 0 && (
                        <>
                            {" · "}
                            <span className="font-medium text-rose-700">{run.overdueCount} overdue</span>
                        </>
                    )}
                </p>
            </div>
        </div>
    );
}

type QuickStatsProps = {
    avgDaysToFill: number | null;
    openRoles: number;
    feesThisMonth: number;
    feesChangePct: number | null;
    invoiceRun: InvoiceRun;
    reviewHref: string;
};

export default function QuickStats({ avgDaysToFill, openRoles, feesThisMonth, feesChangePct, invoiceRun, reviewHref }: QuickStatsProps) {
    const tiles = [
        { value: avgDaysToFill ?? 0, decimals: 0, unit: "days", label: "Avg. time to fill" },
        { value: openRoles, decimals: 0, unit: undefined, label: "Open roles" },
    ];
    const fees = compactMoney(feesThisMonth);
    const TrendIcon = (feesChangePct ?? 0) < 0 ? ArrowDownRight : ArrowUpRight;

    return (
        <div className="flex h-full flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
                {tiles.map((t) => (
                    <Card key={t.label} className="flex h-36 flex-col justify-between rounded-3xl p-5">
                        <p className="num text-5xl font-medium tracking-tight text-foreground">
                            <CountUp value={t.value} decimals={t.decimals} />
                            {t.unit && <span className="ml-1 text-base font-normal text-muted-foreground">{t.unit}</span>}
                        </p>
                        <p className="text-xs text-muted-foreground">{t.label}</p>
                    </Card>
                ))}
            </div>

            <Card className="flex h-36 flex-col justify-between rounded-3xl p-5">
                <div className="flex items-start justify-between">
                    <p className="num text-5xl font-medium tracking-tight text-foreground">
                        <CountUp {...fees} delay={150} />
                    </p>
                    {feesChangePct !== null && (
                        <span className="flex items-center text-xs font-medium text-muted-foreground">
                            <TrendIcon size={14} />
                            {Math.abs(feesChangePct)}%
                        </span>
                    )}
                </div>
                <p className="text-xs text-muted-foreground">Placement fees this month</p>
            </Card>

            <PayrollRun run={invoiceRun} reviewHref={reviewHref} />
        </div>
    );
}
