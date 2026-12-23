import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { roleLabel } from "@/lib/navigation";
import { AccountSettings } from "@/components/space/account-settings";

export const metadata: Metadata = { title: "Settings" };

export default async function BackOfficeSettingsPage() {
  const user = await requireRole(["staff", "admin"]);
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, location")
    .eq("id", user.id)
    .single();

  return (
    <AccountSettings
      data={{
        email: user.email,
        fullName: profile?.full_name ?? "",
        phone: profile?.phone ?? "",
        location: profile?.location ?? "",
        roleLabel: roleLabel(user.role),
      }}
    />
  );
}
