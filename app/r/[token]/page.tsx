import type { Metadata } from "next";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";
import type { ResumeContent } from "@/lib/resume/content";
import { hasResumeContent } from "@/lib/resume/pdf";
import { openResumeShare } from "@/lib/resume/share";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { ShareCommentForm } from "@/components/space/resume-share/comment-form";

export const metadata: Metadata = { title: "Shared resume", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Builder resumes store a flattened copy of their content as text; only show text that adds something. */
function extraText(content: ResumeContent | null, text: string | null): string | null {
  const t = text?.trim();
  if (!t) return null;
  if (!hasResumeContent(content)) return t;
  const known = JSON.stringify(content);
  const lines = t.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.every((l) => known.includes(JSON.stringify(l).slice(1, -1))) ? null : t;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="num text-xs tracking-widest text-muted-foreground uppercase">{title}</h2>
      {children}
    </section>
  );
}

export default async function SharedResumePage({ params }: PageProps<"/r/[token]">) {
  const { token } = await params;
  const share = await openResumeShare(token);
  if (!share) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <h1 className="sr-only">This link isn&apos;t active</h1>
        <EmptyState title="This link isn't active" description="The resume link has expired, was turned off, or is mistyped. Ask the person who sent it for a new one." action={{ label: "Go to Agosto ACQ", href: "/" }} />
      </div>
    );
  }
  const c = share.content;
  const structured = hasResumeContent(c);
  const text = extraText(c, share.resumeText);
  const owner = share.ownerFirstName || "The owner";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <article className="flex min-w-0 flex-col gap-8 rounded-3xl border bg-background p-6 md:p-10">
        <header className="flex flex-col gap-1 border-b pb-6">
          <h1 className="text-3xl font-semibold wrap-break-word">{share.ownerFirstName ? `${share.ownerFirstName}'s resume` : share.title}</h1>
          {share.ownerFirstName && <p className="text-muted-foreground">{share.title}</p>}
        </header>
        {structured && c && (
          <>
            {c.summary && (
              <Section title="Summary">
                <p className="leading-relaxed whitespace-pre-line">{c.summary}</p>
              </Section>
            )}
            {Boolean(c.experience?.length) && (
              <Section title="Experience">
                {c.experience!.map((job, i) => (
                  <div key={i} className="flex flex-col gap-1">
                    <h3 className="font-semibold">{job.title}</h3>
                    <p className="text-sm text-muted-foreground">{[job.company, job.location, [job.start, job.end].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}</p>
                    {job.bullets.length > 0 && (
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                        {job.bullets.map((b, j) => (
                          <li key={j}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </Section>
            )}
            {Boolean(c.skills?.length) && (
              <Section title="Skills">
                <div className="flex flex-wrap gap-2">
                  {c.skills!.map((s) => (
                    <Badge key={s} variant="secondary">
                      {s}
                    </Badge>
                  ))}
                </div>
              </Section>
            )}
            {Boolean(c.education?.length) && (
              <Section title="Education">
                {c.education!.map((e, i) => (
                  <div key={i}>
                    <p className="font-medium">{e.school}</p>
                    <p className="text-sm text-muted-foreground">{[e.degree, e.year].filter(Boolean).join(" · ")}</p>
                  </div>
                ))}
              </Section>
            )}
            {Boolean(c.certifications?.length) && (
              <Section title="Certifications">
                <ul className="list-disc pl-5 text-sm">
                  {c.certifications!.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </Section>
            )}
          </>
        )}
        {text && (
          <Section title={structured ? "Uploaded resume" : "Resume"}>
            <p className="text-sm leading-relaxed whitespace-pre-line wrap-break-word">{text}</p>
          </Section>
        )}
        {!structured && !text && <p className="text-muted-foreground">This resume doesn&apos;t have any content yet.</p>}
      </article>
      <aside className="flex flex-col gap-4 rounded-3xl border bg-background p-5 lg:sticky lg:top-6">
        <h2 className="text-lg font-semibold">Feedback</h2>
        {share.allowComments ? (
          <ShareCommentForm token={token} owner={owner} comments={share.comments} />
        ) : (
          <p className="text-sm text-muted-foreground">Comments are turned off for this link.</p>
        )}
        {share.expiresAt && <p className="text-xs text-muted-foreground">Link expires {formatDate(share.expiresAt)}.</p>}
      </aside>
    </div>
  );
}
