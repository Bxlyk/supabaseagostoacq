import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

/** Reached from the reset email via /auth/callback, which signs the user in first. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const user = await getCurrentUser();
  if (!user) redirect("/forgot-password?expired=1");
  const { invite } = await searchParams;
  return <ResetPasswordForm email={user.email} invited={invite === "1"} />;
}
