import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth/session";
import { loadStaff, nameOf } from "@/lib/backoffice/people";
import { loadAccountAccess, loadUser } from "@/lib/data/admin";
import { formatDate, formatDateTime, formatMoney, formatPay, humanize, safeHttpUrl } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { AccountAccessButton } from "@/components/space/backoffice/account-access";
import { MessageButton } from "@/components/space/backoffice/conversation-button";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { ClientRecruiter } from "@/components/space/backoffice/staff-job-order";
import { Detail, LoadError, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Profile" };

function Rows({ empty, children, count }: { empty: string; children: ReactNode; count: number }) {
  return count === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : <ul className="flex flex-col gap-2">{children}</ul>;
}

function Row({ href, title, subtitle, status }: { href?: string; title: string; subtitle?: string; status?: string | null }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
      <div className="min-w-0">
        {href ? <Link href={href} className="font-medium hover:underline">{title}</Link> : <p className="font-medium">{title}</p>}
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {status && <StatusBadge status={status} />}
    </li>
  );
}

function External({ url }: { url: string | null | undefined }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <>{url || "—"}</>;
  return <a href={safe} target="_blank" rel="noreferrer" className="break-all text-brand hover:underline">{safe}</a>;
}

export default async function PersonPage({ params }: PageProps<"/staff/people/[id]">) {
  const me = await requireRole(["staff", "admin"]);
  const { id } = await params;
  const [result, team, access] = await Promise.all([loadUser(id), loadStaff(), me.role === "admin" ? loadAccountAccess(id) : null]);
  if (!result.ok) {
    if (result.error === "User not found.") notFound();
    return <div className="p-6"><LoadError message={result.error} /></div>;
  }
  const u = result.data;
  const p = u.profile;
  const name = p.full_name || p.email || "Unknown";
  const title = u.kind === "client" ? u.client?.company_name || name : name;
  const back = me.role === "admin" ? { href: "/admin/users", label: "Users" } : { href: "/staff/pipeline", label: "Pipeline" };

  return (
    <BackOfficePage
      title={title}
      back={back}
      eyebrow={<span className="flex flex-wrap gap-1"><StatusBadge status={p.role} label={humanize(p.role)} />{p.deactivated_at && <StatusBadge status="deactivated" label="Deactivated" tone="bad" />}</span>}
      description={u.kind === "seeker" ? (u.seeker?.candidate_code ?? undefined) : u.kind === "client" ? name : undefined}
      actions={
        <>
          {u.kind !== "team" && <MessageButton ownerId={id} label={u.thread ? "Open conversation" : "Start conversation"} />}
          {me.role === "admin" && id !== me.id && <AccountAccessButton userId={id} name={name} deactivated={Boolean(p.deactivated_at)} size="default" />}
        </>
      }
    >
      <LoadError message={team.error?.message ?? (access && !access.ok ? access.error : null)} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Contact">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Detail label="Name">{name}</Detail>
              <Detail label="Email"><span className="break-all">{p.email}</span></Detail>
              <Detail label="Phone">{p.phone ?? "—"}</Detail>
              <Detail label="Location">{p.location ?? "—"}</Detail>
              <Detail label="Joined">{formatDate(p.created_at)}</Detail>
              {u.thread && <Detail label="Last message">{formatDateTime(u.thread.last_message_at)}</Detail>}
            </dl>
          </Panel>

          {u.kind === "seeker" && (
            <Panel title="Candidate profile">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Detail label="Target title">{u.seeker?.desired_title ?? u.searchPlan?.target_title ?? "—"}</Detail>
                <Detail label="Target pay">{formatPay(u.seeker?.desired_salary_min ?? null, u.seeker?.desired_salary_max ?? null, "year")}</Detail>
                <Detail label="Experience">{u.seeker?.experience_years != null ? `${u.seeker.experience_years} years` : "—"}</Detail>
                <Detail label="Education">{u.seeker?.education ?? "—"}</Detail>
                <Detail label="Resume score">{u.seeker?.ai_resume_score ?? "—"}</Detail>
                <Detail label="Plan">{humanize(u.subscription?.plan ?? "free")}</Detail>
                <Detail label="Search stage">{humanize(u.searchPlan?.stage)}</Detail>
                <Detail label="LinkedIn"><External url={u.seeker?.linkedin_url} /></Detail>
              </dl>
              {(u.seeker?.skills?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {u.seeker?.skills?.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                {u.seeker?.redacted_resume_text || u.seeker?.hasRedactedFile ? "A redacted resume is ready for employers." : "No redacted resume yet. Create one from an application."}
              </p>
            </Panel>
          )}

          {u.kind === "client" && (
            <Panel title="Company">
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Detail label="Industry">{u.client?.industry ?? "—"}</Detail>
                <Detail label="Company size">{u.client?.company_size ?? "—"}</Detail>
                <Detail label="Website"><External url={u.client?.website} /></Detail>
                <Detail label="Billing email"><span className="break-all">{u.client?.billing_email ?? "—"}</span></Detail>
              </dl>
              <ClientRecruiter id={id} staff={team.staff} value={u.client?.assigned_staff_id ?? null} />
            </Panel>
          )}

          {me.role === "admin" && (
            <Panel title="Role history">
              <Rows empty="No role changes." count={u.roleHistory.length}>
                {u.roleHistory.map((c) => (
                  <Row key={c.id} title={`${humanize(c.old_role)} to ${humanize(c.new_role)}`} subtitle={`${formatDateTime(c.created_at)} · ${nameOf(c.changedBy, "System")}`} />
                ))}
              </Rows>
            </Panel>
          )}
          {access?.ok && access.data.events.length > 0 && (
            <Panel title="Access history">
              <Rows empty="" count={access.data.events.length}>
                {access.data.events.map((e) => (
                  <Row key={e.id} title={humanize(e.event)} subtitle={[formatDateTime(e.created_at), nameOf(e.changedBy, "System"), e.reason].filter(Boolean).join(" · ")} />
                ))}
              </Rows>
            </Panel>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {u.kind === "seeker" && (
            <>
              <Panel title="Applications">
                <Rows empty="No applications yet." count={u.applications.length}>
                  {u.applications.map((a) => (
                    <Row key={a.id} href={a.job_order_id ? `/staff/pipeline/${a.id}` : undefined} title={a.job_title} subtitle={`${a.company} · ${formatDate(a.applied_at)}`} status={a.status} />
                  ))}
                </Rows>
              </Panel>
              <Panel title="Resumes">
                <Rows empty="No resumes yet." count={u.resumes.length}>
                  {u.resumes.map((r) => (
                    <Row key={r.id} title={r.title} subtitle={[r.is_primary ? "Primary" : null, r.ai_score != null ? `Score ${r.ai_score}` : null, formatDate(r.updated_at)].filter(Boolean).join(" · ")} />
                  ))}
                </Rows>
              </Panel>
              <Panel title="Assessments">
                <Rows empty="No assessments yet." count={u.assessments.length}>
                  {u.assessments.map((a) => (
                    <Row key={a.id} href={`/staff/assessments/${a.id}`} title={humanize(a.type)} subtitle={a.score != null ? `Score ${a.score}` : formatDate(a.submitted_at)} status={a.status} />
                  ))}
                </Rows>
              </Panel>
            </>
          )}
          {u.kind === "client" && (
            <>
              <Panel title="Job orders">
                <Rows empty="No job orders yet." count={u.jobOrders.length}>
                  {u.jobOrders.map((j) => (
                    <Row key={j.id} href={`/staff/job-orders/${j.id}`} title={j.title} subtitle={`${j.openings_filled} of ${j.openings} filled · ${formatDate(j.created_at)}`} status={j.status} />
                  ))}
                </Rows>
              </Panel>
              <Panel title="Invoices">
                <Rows empty="No invoices yet." count={u.invoices.length}>
                  {u.invoices.map((i) => (
                    <Row key={i.id} href={`/staff/invoices/${i.id}`} title={i.invoice_number ?? "Invoice"} subtitle={`${formatMoney(i.amount)} · due ${formatDate(i.due_date)}`} status={i.status} />
                  ))}
                </Rows>
              </Panel>
            </>
          )}
        </div>
      </div>
    </BackOfficePage>
  );
}
