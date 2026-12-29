import type { Metadata } from "next";
import { ArrowRight, Plus } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { splitInterviews } from "@/lib/employer/data";
import { formatDate, formatMoney, humanize } from "@/lib/format";
import { isOpenJobOrder } from "@/lib/job-orders";
import { loadError } from "@/lib/seeker/unavailable";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/space/empty-state-03/empty-state";
import { LinkButton } from "@/components/space/kit/link-button";
import { LoadError, PageHeading, StatusBadge } from "@/components/space/kit/page";
import { StatCards } from "@/components/space/statistics-06/stat-cards";
import { WelcomeBanner } from "@/components/space/widget-08/welcome-banner";
import { ListWidget } from "@/components/space/widget-13/list-widget";
import { ScheduleWidget } from "@/components/space/widget-14/schedule-widget";

export const metadata: Metadata = { title: "Hiring overview" };

export default async function EmployerHomePage() {
  const user = await requireRole(["client"]);
  const supabase = await createClient();
  const api = supabase.schema("api");
  const [dash, jobs, placements, interviews, company] = await Promise.all([
    api.rpc("employer_dashboard"),
    api.rpc("employer_job_orders"),
    api.rpc("employer_placements"),
    api.rpc("employer_interviews"),
    supabase.from("client_profiles").select("company_name").eq("id", user.id).maybeSingle(),
  ]);
  const d = dash.data?.[0];
  const orders = jobs.data ?? [];
  const open = orders.filter((o) => isOpenJobOrder(o.status));
  const schedule = splitInterviews(interviews.data ?? []);
  const name = company.data?.company_name ?? user.fullName ?? "there";

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Hiring overview"
        description="Your open roles, candidates and billing at a glance."
        actions={
          <LinkButton href="/employer/jobs/new">
            <Plus /> New job order
          </LinkButton>
        }
      />
      <LoadError message={loadError(dash.error ?? jobs.error ?? placements.error ?? interviews.error, "Could not load your overview.")} />

      {d && (
        <>
          <WelcomeBanner
            title={`Welcome back, ${name}`}
            description={
              d.candidates_waiting > 0
                ? `${d.candidates_waiting} candidate${d.candidates_waiting === 1 ? " is" : "s are"} waiting for your review.`
                : "You're all caught up on candidate reviews."
            }
            stats={[
              { value: d.candidates_waiting, label: "To review" },
              { value: d.openings_remaining, label: "Openings left" },
            ]}
            action={
              d.candidates_waiting > 0 && (
                <LinkButton href="/employer/candidates" variant="secondary">
                  Review new candidates <ArrowRight />
                </LinkButton>
              )
            }
          />
          <StatCards
            items={[
              { title: "Open roles", value: d.open_roles, art: "projects", href: "/employer/jobs" },
              { title: "Waiting reviews", value: d.candidates_waiting, art: "clients", href: "/employer/candidates" },
              { title: "Placements", value: d.active_placements, art: "employees" },
              { title: "Interviews", value: d.interviews_upcoming, art: "events", href: "/employer/interviews" },
              {
                title: "Unpaid",
                value: formatMoney(d.unpaid_total),
                art: "payroll",
                href: "/employer/invoices",
                hint: d.overdue_count > 0 ? `${d.overdue_count} overdue` : undefined,
              },
              { title: "Timesheets", value: d.timesheets_to_approve, art: "reports", href: "/employer/timesheets", hint: "To approve" },
            ]}
          />
        </>
      )}

      {!jobs.error && orders.length === 0 ? (
        <EmptyState
          title="No job orders yet"
          description="Tell Bria who you need and candidates will start showing up here."
          action={{ label: "New job order", href: "/employer/jobs/new" }}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <ListWidget
            title="Job order status"
            empty="No open job orders."
            footer={{ href: "/employer/jobs", label: "View all job orders" }}
            items={open.slice(0, 5).map((o) => ({
              id: o.job_order_id,
              title: o.title,
              description: `${o.openings_filled}/${o.openings} filled${o.candidates_waiting ? ` · ${o.candidates_waiting} to review` : ""}`,
              art: "bag",
              href: `/employer/jobs/${o.job_order_id}`,
              trailing: <StatusBadge status={o.status} />,
            }))}
          />
          <div className="flex min-w-0 flex-col gap-6">
            <ListWidget
              title="Next invoice due"
              empty="No unpaid invoices."
              footer={{ href: "/employer/invoices", label: "View invoices" }}
              items={
                d?.next_invoice_id
                  ? [
                      {
                        id: d.next_invoice_id,
                        title: d.next_invoice_number,
                        description: d.next_invoice_due ? `Due ${formatDate(d.next_invoice_due)}` : "No due date",
                        art: "bank",
                        href: "/employer/invoices",
                        trailing: formatMoney(d.next_invoice_amount),
                      },
                    ]
                  : []
              }
            />
            <ListWidget
              title="Placements"
              empty="No placements yet."
              items={(placements.data ?? []).slice(0, 5).map((p) => ({
                id: p.placement_id,
                title: p.candidate_code,
                description: `${p.job_title} · ${p.start_date ? `starts ${formatDate(p.start_date)}` : humanize(p.job_type)}`,
                art: "chart",
                href: `/employer/jobs/${p.job_order_id}`,
                trailing: <StatusBadge status={p.status} />,
              }))}
            />
          </div>
          <ScheduleWidget
            className="lg:col-span-2"
            title="Interviews"
            description="Bria schedules these with you."
            upcoming={schedule.upcoming.slice(0, 3)}
            past={schedule.past.slice(0, 3)}
            moreHref="/employer/interviews"
          />
        </div>
      )}
    </div>
  );
}
