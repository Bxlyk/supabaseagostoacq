"use server";

import { revalidatePath } from "next/cache";
import { dbError } from "@/lib/actions/result";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type AccountFormState = { ok?: boolean; error?: string; savedAt?: number };

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** Name, phone and location on the signed-in user's own profile row (RLS: own row only). */
export async function saveAccountProfile(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session expired. Sign in again." };

  if (!(formData instanceof FormData)) return { error: "Your name is required." };
  const fullName = text(formData, "full_name");
  const phone = text(formData, "phone");
  const location = text(formData, "location");
  if (!fullName) return { error: "Your name is required." };
  if (fullName.length > 200) return { error: "Keep your name under 200 characters." };
  if (phone.length > 40) return { error: "Enter a valid phone number." };
  if (location.length > 200) return { error: "Keep your location under 200 characters." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: phone || null,
      location: location || null,
    })
    .eq("id", user.id);
  if (error) return { error: dbError(error, "Could not save your profile.").error };

  revalidatePath("/", "layout");
  return { ok: true, savedAt: Date.now() };
}

export async function changePassword(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session expired. Sign in again." };

  if (!(formData instanceof FormData)) return { error: "Use at least 8 characters." };
  const password = text(formData, "password");
  const confirm = text(formData, "confirm");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password.length > 72) return { error: "Use 72 characters or fewer." };
  if (password !== confirm) return { error: "The passwords don't match." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "Choose a password you haven't used here before." };
    if (error.code === "weak_password") return { error: "Choose a stronger password." };
    if (error.code === "reauthentication_needed") return { error: "Sign in again before changing your password." };
    return { error: "Could not change your password. Try again." };
  }

  return { ok: true, savedAt: Date.now() };
}
