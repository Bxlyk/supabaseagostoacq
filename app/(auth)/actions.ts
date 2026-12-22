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
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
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
  if (password.length < 6) return { error: "Use at least 6 characters for your password.", email };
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

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
