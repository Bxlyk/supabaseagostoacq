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

const inputClass = "h-12 border-0 bg-muted shadow-none dark:bg-muted";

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
      <div className="flex w-full max-w-sm flex-1 flex-col justify-center gap-3 text-center">
        <h1 className="text-3xl font-medium">Check your email</h1>
        <p className="text-sm text-muted-foreground">{state.message}</p>
        <Link href="/sign-in" className="inline-flex min-h-11 items-center justify-center text-sm font-medium underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex w-full max-w-sm flex-1 flex-col justify-center gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-3xl font-medium text-foreground">Create your account</h1>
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
                "flex min-h-11 cursor-pointer flex-col gap-2 rounded-2xl border p-4 transition-colors",
                selected ? "border-ink bg-accent" : "border-border hover:bg-muted",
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
        <Label htmlFor="full_name" className="text-sm font-normal">Full name</Label>
        <Input id="full_name" name="full_name" autoComplete="name" required className={inputClass} />
      </div>
      {role === "client" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="company_name" className="text-sm font-normal">Company name</Label>
          <Input id="company_name" name="company_name" autoComplete="organization" required className={inputClass} />
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email" className="text-sm font-normal">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} className={inputClass} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password" className="text-sm font-normal">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </div>

      <Button type="submit" disabled={pending} className="h-12 w-full cursor-pointer text-base hover:bg-primary/80">
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="inline-flex min-h-11 items-center font-medium text-foreground underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
