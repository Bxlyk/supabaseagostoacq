"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeForRole, isSignupRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/session";

export type AuthFormState = {
  error?: string;
  message?: string;
  email?: string;
};

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3100";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData, "email");
  const password = text(formData, "password");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message, email };

  const user = await getCurrentUser();
  redirect(user ? homeForRole(user.role) : "/");
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData, "email");
  const password = text(formData, "password");
  const fullName = text(formData, "full_name");
  const role = text(formData, "role");
  const companyName = text(formData, "company_name");

  if (!isSignupRole(role)) return { error: "Choose job seeker or employer.", email };
  if (!email || !password || !fullName) return { error: "Fill in every field.", email };
  if (password.length < 8) return { error: "Use at least 8 characters for your password.", email };
  if (role === "client" && !companyName) return { error: "Enter your company name.", email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await siteOrigin()}/auth/callback`,
      // The database trigger reads these; it ignores any role except seeker/client.
      data: {
        role,
        full_name: fullName,
        ...(role === "client" ? { company_name: companyName } : {}),
      },
    },
  });
  if (error) return { error: error.message, email };

  if (!data.session) {
    return { message: `Check ${email} for a link to confirm your account.`, email };
  }

  redirect(homeForRole(role));
}

/** Same answer whether or not the email has an account, so the form can't be used to probe for users. */
export async function requestPasswordReset(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData, "email");
  if (!email) return { error: "Enter your email." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
  });
  if (error && error.status === 429) return { error: "Too many requests. Wait a minute and try again.", email };

  return { message: `If ${email} has an account, a reset link is on its way.`, email };
}

export async function setNewPassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "This reset link has expired. Request a new one." };

  const password = text(formData, "password");
  const confirm = text(formData, "confirm");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password !== confirm) return { error: "The passwords don't match." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };

  redirect(homeForRole(user.role));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
