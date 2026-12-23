"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { signIn, type AuthFormState } from "@/app/(auth)/actions";
import { devSignInAsAdmin } from "@/app/(auth)/dev-actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { BrandMark } from "@/components/brand-mark";
import { useMascot } from "@/components/space/login-11/auth-frame";
import { easeOut } from "@/components/space/login-11/glassy-motion";

const IS_DEV = process.env.NODE_ENV === "development";

const linkClass =
  "relative inline-block font-medium text-foreground after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-bottom-left after:scale-x-0 after:bg-foreground after:transition-transform after:duration-300 hover:after:scale-x-100";

const inputClass = "h-12 border-0 bg-muted shadow-none dark:bg-muted";

export function SignInForm({ linkError }: { linkError?: string }) {
  const reduce = useReducedMotion();
  const react = useMascot();
  const shake = useAnimationControls();
  const [showPassword, setShowPassword] = useState(false);
  const [devError, setDevError] = useState("");
  const [devPending, startDev] = useTransition();

  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    async (prev, formData) => {
      const result = await signIn(prev, formData);
      if (result.error) {
        react("nope");
        if (!reduce) {
          shake.start({ x: [0, -5, 5, -3, 3, 0], transition: { duration: 0.5, ease: "easeOut" } });
        }
      }
      return result;
    },
    { error: linkError ? "That sign-in link is invalid or has expired." : undefined },
  );

  const skipToAdmin = () =>
    startDev(async () => {
      setDevError("");
      const result = await devSignInAsAdmin();
      if (result?.error) {
        setDevError(result.error);
        react("nope");
      }
    });

  const error = state.error ?? devError;

  return (
    <>
      <div className="relative flex w-full flex-1 flex-col items-center justify-center gap-4">
        <motion.div
          className="flex w-full max-w-sm flex-col gap-8"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, ease: easeOut }}
        >
          <motion.div
            className="flex flex-col items-center gap-5 text-center"
            animate={{ opacity: pending ? 0.5 : 1 }}
            transition={{ duration: 0.4 }}
          >
            <Link href="/" aria-label="Agosto ACQ home" className="flex items-center gap-2">
              <BrandMark className="size-12" />
            </Link>
            <div className="flex flex-col items-center gap-2">
              <h1 className="text-3xl font-medium text-foreground">Welcome Back</h1>
              <p className="text-sm text-muted-foreground">
                Enter your email and password to access your account
              </p>
            </div>
          </motion.div>

          <motion.form className="flex flex-col gap-6" action={formAction} animate={shake}>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="email" className="text-sm font-normal">
                  Email
                </Label>
                <InputGroup className={inputClass}>
                  <InputGroupInput
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="Enter your email"
                    defaultValue={state.email}
                    onChange={() => react("type")}
                    required
                  />
                </InputGroup>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-sm font-normal">
                    Password
                  </Label>
                  <Link href="/forgot-password" className={`${linkClass} text-sm font-normal text-muted-foreground`}>
                    Forgot password?
                  </Link>
                </div>
                <InputGroup className={inputClass}>
                  <InputGroupInput
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </div>

              <p role="status" className="min-h-5 text-center text-sm text-destructive">
                {error}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <Button
                type="submit"
                disabled={pending || devPending}
                className="h-12 w-full cursor-pointer text-base gap-2 px-4 hover:bg-primary/80 disabled:opacity-100"
              >
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Signing in
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
              {IS_DEV && (
                <Button
                  variant="outline"
                  type="button"
                  onClick={skipToAdmin}
                  disabled={pending || devPending}
                  className="h-12 text-base w-full cursor-pointer gap-3 border-dashed dark:bg-transparent"
                >
                  {devPending ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                  Skip to admin dashboard (dev only)
                </Button>
              )}
            </div>
          </motion.form>
        </motion.div>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/sign-up" className={linkClass}>
          Sign Up
        </Link>
      </p>
    </>
  );
}
