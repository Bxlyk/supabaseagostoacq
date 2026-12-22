import "server-only";
import { createClient } from "@/lib/supabase/server";
import type {
  BackOfficeHomeData,
  ClientFill,
  InterviewItem,
  PendingApplicant,
  ScheduleEvent,
} from "@/components/space/dashboard-shell-13/types";
import { initialsOf } from "@/components/space/dashboard-shell-13/initials";
import { BUSINESS_TIME_ZONE, daysBetween, zonedDateKey, zonedMidnight, zonedParts } from "@/lib/backoffice/time";

const OPEN_ORDER_STATUSES = ["received", "sourcing", "interviewing"];
const HEATMAP_FIRST_HOUR = 8;
const HEATMAP_ROWS = 7;

function monthKey(dateKey: string) {
  return dateKey.slice(0, 7);
}

/** Everything the staff/admin home needs, from base tables staff can read under RLS. */
export async function loadBackOfficeHome(fullName: string | null): Promise<BackOfficeHomeData> {
  const supabase = await createClient();
  const now = new Date();
  const today = zonedParts(now);
  const todayKey = zonedDateKey(now);
  const weekStart = zonedMidnight(today.year, today.month, today.day - today.weekday);
  const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000);
  const since28 = new Date(now.getTime() - 28 * 86_400_000);

  const [seekers, orders, apps, placements, interviews, invoices, messages, clients] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "seeker"),
    supabase.from("job_orders").select("id, title, client_id, job_type, openings, openings_filled, status, created_at"),
    supabase
      .from("applications")
      .select("id, seeker_id, job_order_id, job_title, company, status, applied_at")
      .not("job_order_id", "is", null),
    supabase.from("placements").select("id, seeker_id, job_order_id, hire_date, start_date, fee_amount, status"),
    supabase
      .from("interviews")
      .select("id, application_id, seeker_id, job_order_id, format, scheduled_at, duration_minutes, location_or_link, status")
      .gte("scheduled_at", weekStart.toISOString())
      .lt("scheduled_at", weekEnd.toISOString())
      .neq("status", "cancelled")
      .order("scheduled_at"),
    supabase.from("invoices").select("id, amount, invoice_type, status, due_date, paid_at, created_at"),
    supabase.from("messages").select("created_at").gte("created_at", since28.toISOString()).limit(5000),
    supabase.from("client_profiles").select("id, company_name"),
  ]);

  const orderRows = orders.data ?? [];
  const appRows = apps.data ?? [];
  const placementRows = placements.data ?? [];
  const interviewRows = interviews.data ?? [];
  const orderById = new Map(orderRows.map((o) => [o.id, o]));
  const companyById = new Map((clients.data ?? []).map((c) => [c.id, c.company_name ?? "Employer"]));

  const seekerIds = new Set<string>([
    ...appRows.map((a) => a.seeker_id),
    ...interviewRows.map((i) => i.seeker_id),
    ...placementRows.map((p) => p.seeker_id),
  ]);
  const people = seekerIds.size
    ? (await supabase.from("profiles").select("id, full_name, avatar_url").in("id", [...seekerIds])).data ?? []
    : [];
  const personById = new Map(people.map((p) => [p.id, p]));
  const nameOf = (id: string) => personById.get(id)?.full_name?.trim() || "Candidate";

  const openOrders = orderRows.filter((o) => OPEN_ORDER_STATUSES.includes(o.status ?? ""));
  const openRoles = openOrders.reduce((n, o) => n + Math.max(o.openings - o.openings_filled, 0), 0);

  const thisMonth = monthKey(todayKey);
  const lastMonthDate = new Date(Date.UTC(today.year, today.month - 2, 1));
  const lastMonth = lastMonthDate.toISOString().slice(0, 7);
  const activePlacements = placementRows.filter((p) => p.status !== "did_not_start");
  const hiresThisMonth = activePlacements.filter((p) => monthKey(p.hire_date) === thisMonth).length;
  const feesIn = (month: string) =>
    activePlacements.filter((p) => monthKey(p.hire_date) === month).reduce((n, p) => n + Number(p.fee_amount ?? 0), 0);
  const feesThisMonth = feesIn(thisMonth);
  const feesLastMonth = feesIn(lastMonth);

  const fillDays = activePlacements
    .map((p) => {
      const created = orderById.get(p.job_order_id)?.created_at;
      return created ? daysBetween(zonedDateKey(new Date(created)), p.hire_date) : null;
    })
    .filter((d): d is number => d !== null && d >= 0);

  const countStatus = (status: string) => appRows.filter((a) => a.status === status).length;

  const pendingApplicants: PendingApplicant[] = appRows
    .filter((a) => a.status === "applied")
    .sort((a, b) => (a.applied_at ?? "").localeCompare(b.applied_at ?? ""))
    .slice(0, 6)
    .map((a) => {
      const name = nameOf(a.seeker_id);
      const order = a.job_order_id ? orderById.get(a.job_order_id) : undefined;
      return {
        applicationId: a.id,
        name,
        initials: initialsOf(name),
        avatarUrl: personById.get(a.seeker_id)?.avatar_url ?? null,
        jobTitle: order?.title ?? a.job_title,
        company: order ? companyById.get(order.client_id) ?? a.company : a.company,
        appliedAt: a.applied_at,
      };
    });

  const invoiceRows = invoices.data ?? [];
  const monthInvoices = invoiceRows.filter((i) => i.created_at && monthKey(zonedDateKey(new Date(i.created_at))) === thisMonth);
  const unpaid = invoiceRows.filter((i) => i.status !== "paid" && i.status !== "cancelled" && i.due_date);
  const sumType = (type: string) =>
    monthInvoices.filter((i) => i.invoice_type === type).reduce((n, i) => n + Number(i.amount), 0);
  const upcomingDue = unpaid
    .map((i) => daysBetween(todayKey, i.due_date as string))
    .filter((d) => d >= 0)
    .sort((a, b) => a - b);
  const placementFees = sumType("placement_fee");
  const timesheets = sumType("timesheet");
  const total = monthInvoices.reduce((n, i) => n + Number(i.amount), 0);

  const titleFor = (jobOrderId: string | null) => (jobOrderId ? orderById.get(jobOrderId)?.title : undefined) ?? "Interview";

  const interviewsToday: InterviewItem[] = interviewRows
    .filter((i) => zonedDateKey(new Date(i.scheduled_at)) === todayKey)
    .map((i) => ({
      id: i.id,
      title: titleFor(i.job_order_id),
      candidate: nameOf(i.seeker_id),
      format: i.format,
      scheduledAt: i.scheduled_at,
      durationMinutes: i.duration_minutes,
      link: i.location_or_link,
    }));

  const typeOf = (jobType: string | null) => {
    const t = (jobType ?? "").toLowerCase();
    if (t.includes("full")) return "fullTime" as const;
    if (t.includes("temp") || t.includes("contract")) return "tempContract" as const;
    return "other" as const;
  };
  const jobTypes = { fullTime: 0, tempContract: 0, other: 0, openOrders: openOrders.length };
  for (const o of openOrders) jobTypes[typeOf(o.job_type)] += 1;

  const chatActivity = Array.from({ length: HEATMAP_ROWS }, () => Array<number>(7).fill(0));
  const messageRows = messages.data ?? [];
  for (const m of messageRows) {
    if (!m.created_at) continue;
    const p = zonedParts(new Date(m.created_at));
    const row = HEATMAP_ROWS - 1 - (p.hour - HEATMAP_FIRST_HOUR);
    if (row >= 0 && row < HEATMAP_ROWS) chatActivity[row][p.weekday] += 1;
  }

  const byClient = new Map<string, { openRoles: number; openings: number; filled: number }>();
  for (const o of orderRows) {
    const entry = byClient.get(o.client_id) ?? { openRoles: 0, openings: 0, filled: 0 };
    entry.openings += o.openings;
    entry.filled += o.openings_filled;
    if (OPEN_ORDER_STATUSES.includes(o.status ?? "")) entry.openRoles += Math.max(o.openings - o.openings_filled, 0);
    byClient.set(o.client_id, entry);
  }
  const clientFills: ClientFill[] = [...byClient.entries()]
    .filter(([, c]) => c.openRoles > 0)
    .sort((a, b) => b[1].openRoles - a[1].openRoles)
    .slice(0, 5)
    .map(([clientId, c]) => ({
      clientId,
      company: companyById.get(clientId) ?? "Employer",
      openRoles: c.openRoles,
      fillRate: c.openings ? Math.round((c.filled / c.openings) * 100) : 0,
    }));

  const weekStartKey = zonedDateKey(weekStart);
  const weekEndKey = zonedDateKey(new Date(weekEnd.getTime() - 1));
  const schedule: ScheduleEvent[] = [
    ...interviewRows.map((i) => ({
      id: `interview-${i.id}`,
      kind: "interview" as const,
      title: titleFor(i.job_order_id),
      note: `${nameOf(i.seeker_id)} · ${i.format}`,
      start: i.scheduled_at,
      end: new Date(new Date(i.scheduled_at).getTime() + i.duration_minutes * 60_000).toISOString(),
      people: [nameOf(i.seeker_id)],
    })),
    ...activePlacements
      .filter((p) => p.start_date && p.start_date >= weekStartKey && p.start_date <= weekEndKey)
      .map((p) => {
        const [y, m, d] = (p.start_date as string).split("-").map(Number);
        const start = new Date(zonedMidnight(y, m, d).getTime() + 9 * 3_600_000);
        return {
          id: `start-${p.id}`,
          kind: "start" as const,
          title: `Start · ${titleFor(p.job_order_id)}`,
          note: nameOf(p.seeker_id),
          start: start.toISOString(),
          end: new Date(start.getTime() + 3_600_000).toISOString(),
          people: [nameOf(p.seeker_id)],
        };
      }),
  ];

  const scheduledAppIds = new Set(interviewRows.filter((i) => i.status === "scheduled").map((i) => i.application_id));
  const schedulable = appRows
    .filter((a) => a.status === "interview" && !scheduledAppIds.has(a.id))
    .map((a) => ({
      applicationId: a.id,
      label: `${nameOf(a.seeker_id)} · ${a.job_order_id ? titleFor(a.job_order_id) : a.job_title}`,
    }));

  return {
    firstName: fullName?.trim().split(/\s+/)[0] || "there",
    seekers: seekers.count ?? 0,
    hiresThisMonth,
    openRoles,
    pipeline: {
      inReview: countStatus("reviewing"),
      interviewing: countStatus("interview"),
      offer: countStatus("offer"),
      hired: countStatus("hired"),
    },
    pendingApplicants,
    avgDaysToFill: fillDays.length ? Math.round(fillDays.reduce((a, b) => a + b, 0) / fillDays.length) : null,
    feesThisMonth,
    feesChangePct: feesLastMonth > 0 ? Math.round(((feesThisMonth - feesLastMonth) / feesLastMonth) * 100) : null,
    invoiceRun: {
      monthLabel: now.toLocaleString("en-US", { month: "short", timeZone: BUSINESS_TIME_ZONE }),
      invoiceCount: monthInvoices.length,
      paidCount: monthInvoices.filter((i) => i.status === "paid").length,
      overdueCount: unpaid.filter((i) => i.status === "overdue" || daysBetween(todayKey, i.due_date as string) < 0).length,
      placementFees,
      timesheets,
      other: total - placementFees - timesheets,
      total,
      daysToNextDue: upcomingDue[0] ?? null,
    },
    interviewsToday,
    jobTypes,
    chatActivity,
    messagesLast28Days: messageRows.length,
    clients: clientFills,
    weekStart: weekStart.toISOString(),
    todayIndex: today.weekday,
    schedule,
    schedulable,
  };
}
