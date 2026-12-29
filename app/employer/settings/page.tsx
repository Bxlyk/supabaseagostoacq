import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { loadCompanyProfile } from "@/lib/data/employer";
import { roleLabel } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import { PasswordForm } from "@/components/space/account-settings/password-form";
import { AccountProfileForm } from "@/components/space/account-settings/profile-form";
import { CompanyProfileForm } from "@/components/space/employer-settings/company-profile-form";
import { LoadError, PageHeading } from "@/components/space/kit/page";

export const metadata: Metadata = { title: "Settings" };

export default async function EmployerSettingsPage() {
  const user = await requireRole(["client"]);
  const supabase = await createClient();
  const [company, { data: profile }] = await Promise.all([
    loadCompanyProfile(),
    supabase.from("profiles").select("full_name, phone, location").eq("id", user.id).maybeSingle(),
  ]);
  const c = company.ok ? company.data : null;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeading title="Settings" description="Your company profile, contact details and password." />
      <LoadError message={company.ok ? null : company.error} />
      {c && (
        <CompanyProfileForm
          initial={{
            companyName: c.company_name ?? "",
            industry: c.industry ?? "",
            companySize: c.company_size ?? "",
            website: c.website ?? "",
            billingEmail: c.billing_email ?? "",
          }}
        />
      )}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <AccountProfileForm
          data={{
            email: user.email,
            fullName: profile?.full_name ?? "",
            phone: profile?.phone ?? "",
            location: profile?.location ?? "",
            roleLabel: roleLabel(user.role),
          }}
        />
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <PasswordForm email={user.email} />
      </div>
    </div>
  );
}
