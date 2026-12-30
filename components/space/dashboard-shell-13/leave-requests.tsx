"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Ellipsis, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { setApplicationStatus } from "@/lib/actions/applications";
import { submitCandidate } from "@/lib/actions/backoffice";
import type { PendingApplicant } from "@/components/space/dashboard-shell-13/types";

type ApplicantQueueProps = { applicants: PendingApplicant[]; moreHref?: string };

const appliedFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

// New applicants on Agosto job orders; approving submits them to the employer's anonymous queue, declining closes them
export default function LeaveRequests({ applicants, moreHref }: ApplicantQueueProps) {
    const [resolved, setResolved] = useState<string[]>([]);
    const [, startTransition] = useTransition();
    const requests = applicants.filter((a) => !resolved.includes(a.applicationId));

    const resolve = (applicant: PendingApplicant, approve: boolean) => {
        setResolved((ids) => [...ids, applicant.applicationId]);
        startTransition(async () => {
            const result = approve ? await submitCandidate(applicant.applicationId) : await setApplicationStatus(applicant.applicationId, "declined");
            if (result.ok) {
                toast.success(approve ? `${applicant.name} sent to the employer` : `${applicant.name} declined`);
            } else {
                setResolved((ids) => ids.filter((id) => id !== applicant.applicationId));
                toast.error("Couldn't update that applicant", { description: result.error });
            }
        });
    };

    return (
        <Card id="applicants" className="flex h-full scroll-mt-20 flex-col gap-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <p className="text-base font-medium text-foreground">New applicants</p>
                    <span className="rounded-md bg-(--hr-accent) px-1.5 py-0.5 text-[11px] font-medium text-zinc-900">
                        {requests.length}
                    </span>
                </div>
                {moreHref && (
                    <Link href={moreHref} className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground" aria-label="All candidates">
                        <Ellipsis size={18} />
                    </Link>
                )}
            </div>

            {requests.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
                    <span className="flex size-10 items-center justify-center rounded-full bg-(--hr-accent) text-zinc-900">
                        <Check size={18} />
                    </span>
                    <p className="text-sm text-muted-foreground">All caught up</p>
                </div>
            ) : (
                <div className="flex flex-col">
                    {requests.map((r) => (
                        <div key={r.applicationId} className="group flex items-center gap-3 border-b border-border py-2 last:border-b-0">
                            <Avatar className="size-8 shrink-0">
                                {r.avatarUrl && <AvatarImage src={r.avatarUrl} alt={r.name} />}
                                <AvatarFallback className="text-[11px] font-medium">{r.initials}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                                <p className="wrap-break-word text-sm font-medium text-foreground">{r.name}</p>
                                <p className="wrap-break-word text-xs text-muted-foreground">
                                    {r.jobTitle} · {r.company}
                                    {r.appliedAt && ` · ${appliedFmt.format(new Date(r.appliedAt))}`}
                                </p>
                            </div>
                            {/* Actions show on row hover or keyboard focus; always visible on phones and touch screens */}
                            <div className="flex shrink-0 gap-1 opacity-0 transition-opacity duration-150 max-lg:opacity-100 pointer-coarse:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100">
                                <button
                                    type="button"
                                    onClick={() => resolve(r, false)}
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground max-lg:size-11"
                                    aria-label={`Decline ${r.name}`}
                                >
                                    <X size={14} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => resolve(r, true)}
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-foreground text-background transition-opacity hover:opacity-90 max-lg:size-11"
                                    aria-label={`Submit ${r.name} to the employer`}
                                >
                                    <Check size={14} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </Card>
    );
}
