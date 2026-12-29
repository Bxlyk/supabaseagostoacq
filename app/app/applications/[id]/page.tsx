import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { loadApplicationDetail } from "@/lib/data/seeker";
import { formatDate, formatDateTime, humanize, safeHttpUrl } from "@/lib/format";
import { LinkButton } from "@/components/space/kit/link-button";
import { Detail, LoadError, PageHeading, Panel, StatusBadge } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Application" };

export default async function ApplicationPage({ params }: PageProps<"/app/applications/[id]">) {
  await requireRole(["seeker"]);
  const { id } = await params;
  const result = await loadApplicationDetail(id);
  if (!result.ok) {
    if (result.error === "Application not found.") notFound();
    return <LoadError message={result.error} />;
  }
  const { application: app, agosto, history, reminders, interviews, coverLetters } = result.data;
  const url = safeHttpUrl(app.job_url);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        back={{ href: "/app/applications", label: "Applications" }}
        eyebrow={app.company}
        title={app.job_title}
        actions={
          <>
            <LinkButton variant="outline" href={`/app/cover-letters?job=app:${app.id}`}>
              Cover letter
            </LinkButton>
            <LinkButton variant="outline" href={`/app/practice?job=app:${app.id}`}>
              Practice interview
            </LinkButton>
          </>
        }
      />
      <Panel title="Overview" action={<StatusBadge status={app.status} />}>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Detail label="Applied">{formatDate(app.applied_at)}</Detail>
          <Detail label="Location">{app.location ?? "—"}</Detail>
          <Detail label="Source">{agosto ? "Agosto" : humanize(app.source)}</Detail>
        </dl>
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className="w-fit text-sm font-medium text-brand">
            Open job posting
          </a>
        )}
        {app.notes && <p className="rounded-2xl bg-muted p-3 text-sm whitespace-pre-wrap">{app.notes}</p>}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Status history">
          {history.length === 0 && <p className="text-sm text-muted-foreground">No status changes yet.</p>}
          <ol className="flex flex-col gap-3">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2">
                  {h.from_status && <span className="text-muted-foreground">{humanize(h.from_status)} →</span>}
                  <StatusBadge status={h.to_status} />
                </span>
                <span className="text-xs text-muted-foreground">{formatDateTime(h.changed_at)}</span>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Reminders">
          {reminders.length === 0 && <p className="text-sm text-muted-foreground">No reminders for this application.</p>}
          <ul className="flex flex-col gap-3">
            {reminders.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/60 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{r.note || "Follow up"}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(r.remind_at)}</p>
                </div>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Interviews">
          {interviews.length === 0 && <p className="text-sm text-muted-foreground">No interviews scheduled.</p>}
          <ul className="flex flex-col gap-3">
            {interviews.map((i) => (
              <li key={i.id} className="flex flex-col gap-1 rounded-2xl bg-muted/60 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{formatDateTime(i.scheduled_at)}</p>
                  <StatusBadge status={i.status} />
                </div>
                <p className="text-muted-foreground wrap-break-word">
                  {humanize(i.format)} · {i.duration_minutes} min{i.location_or_link ? ` · ${i.location_or_link}` : ""}
                </p>
                {i.notes && <p className="whitespace-pre-wrap">{i.notes}</p>}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Cover letters">
          {coverLetters.length === 0 && <p className="text-sm text-muted-foreground">No cover letter is linked to this application.</p>}
          <ul className="flex flex-col gap-2">
            {coverLetters.map((c) => (
              <li key={c.id}>
                <Link href="/app/cover-letters" className="text-sm font-medium text-brand">
                  {c.title}
                </Link>
                <span className="ml-2 text-xs text-muted-foreground">{formatDate(c.updated_at)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
