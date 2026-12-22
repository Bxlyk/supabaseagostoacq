"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { BriefcaseBusiness, Search } from "lucide-react";
import { signUp, type AuthFormState } from "@/app/(auth)/actions";
import type { SignupRole } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ROLE_OPTIONS = [
  {
    value: "seeker",
    title: "I'm looking for a job",
    description: "Resume score, matched jobs, and a tracker.",
    icon: Search,
  },
  {
    value: "client",
    title: "I'm hiring",
    description: "Send job orders and review candidates.",
    icon: BriefcaseBusiness,
  },
] as const satisfies ReadonlyArray<{ value: SignupRole; title: string; description: string; icon: typeof Search }>;

export function SignUpForm({ initialRole }: { initialRole: SignupRole }) {
  const [role, setRole] = useState<SignupRole>(initialRole);
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(signUp, {});

  if (state.message) {
    return (
      <div className="flex flex-col gap-3 text-center">
        <h1 className="text-2xl font-semibold">Check your email</h1>
        <p className="text-sm text-muted-foreground">{state.message}</p>
        <Link href="/sign-in" className="text-sm font-medium underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold">Create your account</h1>
        <p className="text-sm text-muted-foreground">Tell us how you&apos;ll use Agosto ACQ.</p>
      </div>

      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <legend className="sr-only">Account type</legend>
        {ROLE_OPTIONS.map((option) => {
          const Icon = option.icon;
          const selected = role === option.value;
          return (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer flex-col gap-2 rounded-2xl border p-4 transition-colors",
                selected ? "border-foreground bg-accent" : "border-border hover:bg-muted",
              )}
            >
              <input
                type="radio"
                name="role"
                value={option.value}
                checked={selected}
                onChange={() => setRole(option.value)}
                className="sr-only"
              />
              <Icon className="size-5" />
              <span className="text-sm font-medium">{option.title}</span>
              <span className="text-xs text-muted-foreground">{option.description}</span>
            </label>
          );
        })}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="full_name">Full name</Label>
        <Input id="full_name" name="full_name" autoComplete="name" required className="h-10" />
      </div>
      {role === "client" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="company_name">Company name</Label>
          <Input id="company_name" name="company_name" autoComplete="organization" required className="h-10" />
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className="h-10" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={6} required className="h-10" />
      </div>

      <Button type="submit" disabled={pending} className="h-11 rounded-full">
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-foreground underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
