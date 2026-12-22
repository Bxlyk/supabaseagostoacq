import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/app-shell/page-header";
import { HireForm } from "@/app/admin/hires/hire-form";
import { PlacementStatusForm } from "@/app/admin/hires/placement-status-form";

export const metadata: Metadata = { title: "Mark as hired" };

const HIREABLE_STATUSES = ["reviewing", "interview", "offer"];
const TIMESHEET_JOB_TYPES = new Set(["Contract", "Temp", "Temp-to-hire"]);

const dateFmt = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default async function MarkAsHiredPage({ searchParams }: PageProps<"/admin/hires">) {
  await requireRole(["admin"]);
  const { q } = await searchParams;
  const query = (typeof q === "string" ? q : "").trim().toLowerCase();
  const supabase = await createClient();

  const { data: apps } = await supabase
    .from("applications")
    .select("id, seeker_id, job_order_id, status, updated_at")
    .not("job_order_id", "is", null)
    .in("status", HIREABLE_STATUSES)
    .order("updated_at", { ascending: false });

  const seekerIds = [...new Set((apps ?? []).map((a) => a.seeker_id))];
  const jobIds = [...new Set((apps ?? []).flatMap((a) => (a.job_order_id ? [a.job_order_id] : [])))];

  const [people, codes, jobs, placements] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email").in("id", seekerIds),
    supabase.from("seeker_profiles").select("id, candidate_code").in("id", seekerIds),
    supabase.from("job_orders").select("id, title, job_type, openings, openings_filled, client_id").in("id", jobIds),
    supabase.schema("reporting").from("placements_detail").select("*").order("hire_date", { ascending: false }).limit(25),
  ]);

  const clientIds = [...new Set((jobs.data ?? []).map((j) => j.client_id))];
  const { data: clients } = await supabase.from("client_profiles").select("id, company_name").in("id", clientIds);

  const personById = new Map((people.data ?? []).map((p) => [p.id, p]));
  const codeById = new Map((codes.data ?? []).map((c) => [c.id, c.candidate_code]));
  const jobById = new Map((jobs.data ?? []).map((j) => [j.id, j]));
  const companyById = new Map((clients ?? []).map((c) => [c.id, c.company_name]));

  const matches = (...fields: (string | null | undefined)[]) =>
    !query || fields.some((f) => f?.toLowerCase().includes(query));
  const readyApps = (apps ?? []).filter((app) => {
    const person = personById.get(app.seeker_id);
    const job = app.job_order_id ? jobById.get(app.job_order_id) : undefined;
    return matches(person?.full_name, person?.email, codeById.get(app.seeker_id), job?.title, job ? companyById.get(job.client_id) : null);
  });
  const recentPlacements = (placements.data ?? []).filter((p) =>
    matches(p.candidate_name, p.candidate_code, p.job_title, p.client_company),
  );

  return (
    <div className="mx-auto max-w-7xl p-6">
      <PageHeader
        title="Mark as hired"
        description={
          query
            ? `Showing matches for "${query}".`
            : "One step updates the application, placement, job order openings, invoice and employer notice."
        }
      />

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Ready to hire</h2>
        {readyApps.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
            {query ? "No candidates match that search." : "No candidates in review, interview or offer on an Agosto job order."}
          </div>
        )}
        {readyApps.map((app) => {
          const person = personById.get(app.seeker_id);
          const job = app.job_order_id ? jobById.get(app.job_order_id) : undefined;
          const full = job ? job.openings_filled >= job.openings : false;
          return (
            <details key={app.id} className="group rounded-2xl border border-border bg-card">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-5">
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium">
                    {person?.full_name ?? person?.email ?? "Unknown"}{" "}
                    <span className="num text-sm text-muted-foreground">{codeById.get(app.seeker_id)}</span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {job?.title ?? "Job order"} · {job ? companyById.get(job.client_id) ?? "Employer" : ""}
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
        <div className="overflow-hidden rounded-2xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Job</TableHead>
                <TableHead>Hired</TableHead>
                <TableHead className="text-right">Fee</TableHead>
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
                <TableRow key={p.placement_id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span>{p.candidate_name}</span>
                      <span className="num text-xs text-muted-foreground">{p.candidate_code}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span>{p.job_title}</span>
                      <span className="text-xs text-muted-foreground">{p.client_company}</span>
                    </div>
                  </TableCell>
                  <TableCell className="num">{p.hire_date ? dateFmt.format(new Date(`${p.hire_date}T00:00:00`)) : "—"}</TableCell>
                  <TableCell className="num text-right">{p.fee_amount != null ? money.format(p.fee_amount) : "—"}</TableCell>
                  <TableCell>
                    {p.placement_id && p.status ? (
                      <PlacementStatusForm placementId={p.placement_id} current={p.status} />
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
