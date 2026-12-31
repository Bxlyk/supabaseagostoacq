"use client";

import Link from "next/link";
import { useActionState } from "react";
import { motion } from "motion/react";
import { Loader2, MailCheck } from "lucide-react";
import { requestPasswordReset, type AuthFormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { BrandWordmark } from "@/components/brand-mark";
import { easeOut } from "@/components/space/login-11/glassy-motion";

const linkClass =
  "relative inline-flex min-h-11 items-center font-medium text-foreground after:absolute after:bottom-2 after:left-0 after:h-px after:w-full after:origin-bottom-left after:scale-x-0 after:bg-foreground after:transition-transform after:duration-300 hover:after:scale-x-100";

const inputClass = "h-12 border-0 bg-muted shadow-none dark:bg-muted";

export function ForgotPasswordForm({ expired }: { expired: boolean }) {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    requestPasswordReset,
    { error: expired ? "That reset link has expired. Request a new one." : undefined },
  );

  return (
    <>
      <div className="relative flex w-full flex-1 flex-col items-center justify-center gap-4">
        <motion.div
          className="flex w-full max-w-sm flex-col gap-8"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, ease: easeOut }}
        >
          <div className="flex flex-col items-center gap-5 text-center">
            <Link href="/" aria-label="Agosto ACQ home" className="hidden min-h-11 items-center lg:flex">
              <BrandWordmark className="h-9" />
            </Link>
            <div className="flex flex-col items-center gap-2">
              <h1 className="text-3xl font-medium text-foreground">Reset your password</h1>
              <p className="text-sm text-muted-foreground">
                Enter the email you sign in with and we&apos;ll send you a link to choose a new password
              </p>
            </div>
          </div>

          {state.message ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-muted p-6 text-center">
              <MailCheck className="size-6 text-mint-ink" />
              <p role="status" className="text-sm text-foreground">
                {state.message}
              </p>
              <p className="text-sm text-muted-foreground">The link works once and expires after an hour.</p>
            </div>
          ) : (
            <form className="flex flex-col gap-6" action={formAction}>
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
                      required
                    />
                  </InputGroup>
                </div>
                <p role="status" className="min-h-5 text-center text-sm text-destructive">
                  {state.error}
                </p>
              </div>
              <Button
                type="submit"
                disabled={pending}
                className="h-12 w-full cursor-pointer gap-2 px-4 text-base hover:bg-primary/80 disabled:opacity-100"
              >
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Sending link
                  </>
                ) : (
                  "Send reset link"
                )}
              </Button>
            </form>
          )}
        </motion.div>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/sign-in" className={linkClass}>
          Back to sign in
        </Link>
      </p>
    </>
  );
}
