"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type SettingsFormState = { ok?: boolean; error?: string; savedAt?: number };

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalNumber(formData: FormData, key: string) {
  const raw = text(formData, key).replace(/[$,\s]/g, "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : Number.NaN;
}

export async function saveSeekerProfile(_prev: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  const user = await requireRole(["seeker"]);

  const fullName = text(formData, "full_name");
  if (!fullName) return { error: "Your name is required." };

  const experienceYears = optionalNumber(formData, "experience_years");
  const salaryMin = optionalNumber(formData, "desired_salary_min");
  const salaryMax = optionalNumber(formData, "desired_salary_max");
  if ([experienceYears, salaryMin, salaryMax].some((n) => Number.isNaN(n))) {
    return { error: "Years and salary must be positive numbers." };
  }
  if (salaryMin != null && salaryMax != null && salaryMin > salaryMax) {
    return { error: "Minimum salary can't be more than the maximum." };
  }

  const skills = formData
    .getAll("skills")
    .flatMap((s) => (typeof s === "string" && s.trim() ? [s.trim()] : []));

  const supabase = await createClient();
  const [profile, seeker] = await Promise.all([
    supabase
      .from("profiles")
      .update({
        full_name: fullName,
        phone: text(formData, "phone") || null,
        location: text(formData, "location") || null,
      })
      .eq("id", user.id),
    supabase
      .from("seeker_profiles")
      .update({
        linkedin_url: text(formData, "linkedin_url") || null,
        education: text(formData, "education") || null,
        experience_years: experienceYears == null ? null : Math.round(experienceYears),
        desired_title: text(formData, "desired_title") || null,
        job_type_preference: text(formData, "job_type_preference") || null,
        desired_salary_min: salaryMin,
        desired_salary_max: salaryMax,
        skills,
      })
      .eq("id", user.id),
  ]);

  const error = profile.error ?? seeker.error;
  if (error) return { error: error.message };

  revalidatePath("/app", "layout");
  return { ok: true, savedAt: Date.now() };
}

export async function changePassword(_prev: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireRole(["seeker"]);

  const password = text(formData, "password");
  const confirm = text(formData, "confirm");
  if (password.length < 6) return { error: "Use at least 6 characters." };
  if (password !== confirm) return { error: "The passwords don't match." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };

  return { ok: true, savedAt: Date.now() };
}
