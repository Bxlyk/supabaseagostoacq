"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type HireFormState = { ok?: boolean; error?: string };

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function money(formData: FormData, key: string) {
  const raw = text(formData, key).replace(/[$,\s]/g, "");
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : Number.NaN;
}

export async function markAsHired(_prev: HireFormState, formData: FormData): Promise<HireFormState> {
  await requireRole(["admin"]);

  const applicationId = text(formData, "application_id");
  const hireDate = text(formData, "hire_date");
  const startDate = text(formData, "start_date") || undefined;
  const payPeriod = text(formData, "pay_period") || undefined;
  const note = text(formData, "note") || undefined;
  const payRate = money(formData, "pay_rate");
  const feeAmount = money(formData, "fee_amount");
  const billRate = money(formData, "bill_rate");

  if (!applicationId || !hireDate) return { error: "Hire date is required." };
  if ([payRate, feeAmount, billRate].some((n) => Number.isNaN(n))) {
    return { error: "Amounts must be positive numbers." };
  }

  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("admin_mark_as_hired", {
    p_application_id: applicationId,
    p_hire_date: hireDate,
    p_start_date: startDate,
    p_pay_rate: payRate,
    p_pay_period: payPeriod,
    p_fee_amount: feeAmount,
    p_bill_rate: billRate,
    p_note: note,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/hires");
  revalidatePath("/admin");
  return { ok: true };
}

export async function setPlacementStatus(_prev: HireFormState, formData: FormData): Promise<HireFormState> {
  await requireRole(["admin"]);

  const placementId = text(formData, "placement_id");
  const status = text(formData, "status");
  const note = text(formData, "note") || undefined;
  if (!placementId || !status) return { error: "Choose a status." };

  const supabase = await createClient();
  const { error } = await supabase.schema("api").rpc("admin_set_placement_status", {
    p_placement_id: placementId,
    p_status: status,
    p_note: note,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/hires");
  revalidatePath("/admin");
  return { ok: true };
}
