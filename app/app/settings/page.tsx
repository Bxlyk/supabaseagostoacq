import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { SeekerSettings } from "@/components/space/seeker-settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SeekerSettingsPage() {
  const user = await requireRole(["seeker"]);
  const supabase = await createClient();

  const [{ data: profile }, { data: seeker }] = await Promise.all([
    supabase.from("profiles").select("full_name, email, phone, location").eq("id", user.id).single(),
    supabase
      .from("seeker_profiles")
      .select(
        "candidate_code, linkedin_url, education, experience_years, desired_title, job_type_preference, desired_salary_min, desired_salary_max, skills",
      )
      .eq("id", user.id)
      .single(),
  ]);

  return (
    <SeekerSettings
      data={{
        email: profile?.email ?? user.email,
        fullName: profile?.full_name ?? "",
        phone: profile?.phone ?? "",
        location: profile?.location ?? "",
        candidateCode: seeker?.candidate_code ?? "",
        linkedinUrl: seeker?.linkedin_url ?? "",
        education: seeker?.education ?? "",
        experienceYears: seeker?.experience_years ?? null,
        desiredTitle: seeker?.desired_title ?? "",
        jobTypePreference: seeker?.job_type_preference ?? "",
        desiredSalaryMin: seeker?.desired_salary_min ?? null,
        desiredSalaryMax: seeker?.desired_salary_max ?? null,
        skills: seeker?.skills ?? [],
      }}
    />
  );
}
