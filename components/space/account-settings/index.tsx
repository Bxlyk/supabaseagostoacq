import { AccountProfileForm } from "@/components/space/account-settings/profile-form";
import { PasswordForm } from "@/components/space/account-settings/password-form";
import type { AccountSettingsData } from "@/components/space/account-settings/types";

/** Staff/admin settings: Space user-profile-01 sections (profile + password), wired to Supabase. */
export function AccountSettings({ data }: { data: AccountSettingsData }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-medium tracking-tight text-foreground md:text-3xl">Settings</h1>
        <p className="text-base text-muted-foreground">Your name, contact details and password.</p>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <AccountProfileForm data={data} />
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <PasswordForm email={data.email} />
      </div>
    </div>
  );
}
