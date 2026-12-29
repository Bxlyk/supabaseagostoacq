"use server";

import { fail, type ActionResult } from "@/lib/actions/result";
import { zonedDateKey } from "@/lib/backoffice/time";
import { loadStaffInvoices, loadStaffJobOrders, loadStaffTimesheets, type JobOrderFilter } from "@/lib/data/backoffice";
import { toCsv, type CsvFile } from "@/lib/data/csv";
import { isReportName, loadReport, readReport, type DateRange } from "@/lib/data/reports";
import { loader, stop } from "@/lib/data/shared";

const stamp = () => zonedDateKey(new Date());

/** Admin: fetch a report from a client component, for example when the date range changes. */
export async function getReport(name: string, range: DateRange = {}) {
  return loadReport(name, range);
}

/** Admin: a report as CSV. */
export async function exportReportCsv(name: string, range: DateRange = {}): Promise<ActionResult<CsvFile & { truncated: boolean }>> {
  return loader(["admin"], "Could not export the report.", async (db) => {
    if (!isReportName(name)) stop("Pick a report.");
    const report = await readReport(db, name, range);
    const span = report.from || report.to ? `${report.from ?? "start"}_to_${report.to ?? stamp()}` : stamp();
    return { ...toCsv(`${name}_${span}.csv`, report.rows), truncated: report.truncated };
  });
}

export async function exportJobOrdersCsv(filter: JobOrderFilter = {}): Promise<ActionResult<CsvFile>> {
  const result = await loadStaffJobOrders(filter);
  if (!result.ok) return fail(result.error);
  const records = result.data.map((j) => ({
    title: j.title,
    employer: j.employer?.company ?? j.employer?.name,
    status: j.status,
    urgency: j.urgency,
    job_type: j.job_type,
    location: j.location,
    openings: j.openings,
    openings_filled: j.openings_filled,
    applicants: j.applicants,
    pending_reviews: j.pendingReviews,
    pay_min: j.pay_min,
    pay_max: j.pay_max,
    pay_period: j.pay_period,
    start_date: j.start_date,
    recruiter: j.recruiter?.name,
    created_at: j.created_at,
  }));
  return { ok: true, data: toCsv(`job_orders_${stamp()}.csv`, records) };
}

export async function exportInvoicesCsv(filter: { status?: string | null; clientId?: string | null } = {}): Promise<ActionResult<CsvFile>> {
  const result = await loadStaffInvoices(filter);
  if (!result.ok) return fail(result.error);
  const records = result.data.map((i) => ({
    invoice_number: i.invoice_number,
    employer: i.employer?.company ?? i.employer?.name,
    type: i.invoice_type,
    description: i.description,
    amount: i.amount,
    status: i.status,
    due_date: i.due_date,
    sent_at: i.sent_at,
    paid_at: i.paid_at,
  }));
  return { ok: true, data: toCsv(`invoices_${stamp()}.csv`, records) };
}

export async function exportTimesheetsCsv(filter: { status?: string | null; clientId?: string | null; from?: string | null; to?: string | null } = {}): Promise<ActionResult<CsvFile>> {
  const result = await loadStaffTimesheets(filter);
  if (!result.ok) return fail(result.error);
  const records = result.data.timesheets.map((t) => ({
    week_start: t.week_start,
    employer: t.placement?.employer?.company ?? t.placement?.employer?.name,
    job_title: t.placement?.jobTitle,
    candidate_code: t.placement?.candidate?.candidateCode,
    hours: t.hours,
    bill_rate: t.placement?.billRate,
    status: t.status,
  }));
  return { ok: true, data: toCsv(`timesheets_${stamp()}.csv`, records) };
}
