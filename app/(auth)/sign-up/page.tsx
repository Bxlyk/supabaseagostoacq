import type { Metadata } from "next";
import { isSignupRole } from "@/lib/auth/roles";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  const { as } = await searchParams;
  return <SignUpForm initialRole={isSignupRole(as) ? as : "seeker"} />;
}
