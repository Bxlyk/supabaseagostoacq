import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { companyOf, nameOf } from "@/lib/backoffice/people";
import { loadHireCandidates, loadPlacements } from "@/lib/data/backoffice";
import { formatDate, formatMoney } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { HireForm } from "@/app/admin/hires/hire-form";
import { PlacementStatusForm } from "@/app/admin/hires/placement-status-form";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LoadError } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Mark as hired" };

const TIMESHEET_JOB_TYPES = new Set(["Contract", "Temp", "Temp-to-hire"]);

export default async function MarkAsHiredPage({ searchParams }: PageProps<"/admin/hires">) {
  await requireRole(["admin"]);
  const { q } = await searchParams;
  const query = (typeof q === "string" ? q : "").trim().toLowerCase();
  const [candidates, placements] = await Promise.all([loadHireCandidates(), loadPlacements()]);
  const matches = (...fields: (string | null | undefined)[]) =>
    !query || fields.some((f) => f?.toLowerCase().includes(query));
  const readyApps = (candidates.ok ? candidates.data : []).filter((a) =>
    matches(a.candidate?.name, a.candidate?.email, a.candidate?.candidateCode, a.job?.title, a.employer?.company),
  );
  const recentPlacements = (placements.ok ? placements.data : [])
    .filter((p) => matches(p.candidate?.name, p.candidate?.candidateCode, p.jobTitle, p.employer?.company))
    .slice(0, 25);

  return (
    <BackOfficePage
      title="Mark as hired"
      description={
        query
          ? `Showing matches for "${query}".`
          : "One step updates the application, placement, job order openings, invoice and employer notice."
      }
    >
      <LoadError message={!candidates.ok ? candidates.error : !placements.ok ? placements.error : null} />
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Ready to hire</h2>
        {readyApps.length === 0 && (
          <EmptyState
            compact
            title={query ? "No candidates match that search" : "No one is ready to hire"}
            description={query ? "Try a candidate code, name, job or employer." : "Move a candidate to review, interview or offer, then come back to mark the hire."}
            action={{ label: query ? "Clear search" : "Open pipeline", href: query ? "/admin/hires" : "/staff/pipeline" }}
          />
        )}
        {readyApps.map((app) => {
          const job = app.job;
          const full = job ? job.openings_filled >= job.openings : false;
          return (
            <details key={app.id} className="group rounded-3xl border border-border bg-card">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-5">
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium">
                    {nameOf(app.candidate)}{" "}
                    <span className="num text-sm text-muted-foreground">{app.candidate?.candidateCode}</span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {job?.title ?? "Job order"} · {job ? companyOf(app.employer) : ""}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {job && (
                    <span className="num text-xs text-muted-foreground">
                      {job.openings_filled}/{job.openings} filled
                    </span>
                  )}
                  <Badge variant="outline" className="capitalize">{app.status}</Badge>
                </div>
              </summary>
              <div className="border-t border-border p-5">
                {full ? (
                  <p className="text-sm text-muted-foreground">All openings on this job order are filled.</p>
                ) : (
                  <HireForm applicationId={app.id} isTimesheetJob={TIMESHEET_JOB_TYPES.has(job?.job_type ?? "")} />
                )}
              </div>
            </details>
          );
        })}
      </section>

      <section className="mt-12 flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Recent placements</h2>
        <div className="flex flex-col gap-3 lg:hidden">
          {recentPlacements.length === 0 && <p className="rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No placements yet.</p>}
          {recentPlacements.map((p) => (
            <article key={p.id} className="rounded-3xl border border-border bg-card p-4">
              <Link href={`/staff/placements/${p.id}`} className="font-medium text-brand hover:underline">
                {nameOf(p.candidate)}
              </Link>
              <p className="num text-xs text-muted-foreground">{p.candidate?.candidateCode}</p>
              <p className="mt-2 text-sm">{p.jobTitle}</p>
              <p className="text-xs text-muted-foreground">{companyOf(p.employer)}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="num">{formatDate(p.hire_date)}</span>
                <span className="num">{p.fee_amount != null ? formatMoney(p.fee_amount) : p.bill_rate != null ? `${formatMoney(p.bill_rate)}/h` : "—"}</span>
              </div>
              <div className="mt-3">
                <PlacementStatusForm key={p.status} placementId={p.id} current={p.status} />
              </div>
            </article>
          ))}
        </div>
        <div className="hidden overflow-x-auto rounded-3xl border border-border lg:block">
          <Table className="min-w-[40rem]">
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Job</TableHead>
                <TableHead>Hired</TableHead>
                <TableHead className="text-right">Fee or rate</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentPlacements.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No placements yet.
                  </TableCell>
                </TableRow>
              )}
              {recentPlacements.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <Link href={`/staff/placements/${p.id}`} className="font-medium text-brand hover:underline">{nameOf(p.candidate)}</Link>
                      <span className="num text-xs text-muted-foreground">{p.candidate?.candidateCode}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span>{p.jobTitle}</span>
                      <span className="text-xs text-muted-foreground">{companyOf(p.employer)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="num">{formatDate(p.hire_date)}</TableCell>
                  <TableCell className="num text-right">{p.fee_amount != null ? formatMoney(p.fee_amount) : p.bill_rate != null ? `${formatMoney(p.bill_rate)}/h` : "—"}</TableCell>
                  <TableCell>
                    <PlacementStatusForm key={p.status} placementId={p.id} current={p.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </BackOfficePage>
  );
}
