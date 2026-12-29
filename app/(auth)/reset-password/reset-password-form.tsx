"use client";

import Link from "next/link";
import { useActionState } from "react";
import { motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { setNewPassword, type AuthFormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { BrandMark } from "@/components/brand-mark";
import { useMascot } from "@/components/space/login-11/auth-frame";
import { easeOut } from "@/components/space/login-11/glassy-motion";

const inputClass = "h-12 border-0 bg-muted shadow-none dark:bg-muted";

export function ResetPasswordForm({ email, invited = false }: { email: string; invited?: boolean }) {
  const react = useMascot();
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(async (prev, formData) => {
    const result = await setNewPassword(prev, formData);
    if (result.error) react("nope");
    return result;
  }, {});

  return (
    <div className="relative flex w-full flex-1 flex-col items-center justify-center gap-4">
      <motion.div
        className="flex w-full max-w-sm flex-col gap-8"
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35, ease: easeOut }}
      >
        <div className="flex flex-col items-center gap-5 text-center">
          <Link href="/" aria-label="Agosto ACQ home" className="flex items-center gap-2">
            <BrandMark className="size-12" />
          </Link>
          <div className="flex flex-col items-center gap-2">
            <h1 className="text-3xl font-medium text-foreground">{invited ? "Welcome to Agosto ACQ" : "Choose a new password"}</h1>
            <p className="text-sm text-muted-foreground">{invited ? `Set a password for ${email}` : `For ${email}`}</p>
          </div>
        </div>

        <form className="flex flex-col gap-6" action={formAction}>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="password" className="text-sm font-normal">
                New password
              </Label>
              <InputGroup className={inputClass}>
                <InputGroupInput
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  minLength={8}
                  onChange={() => react("type")}
                  required
                />
              </InputGroup>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirm" className="text-sm font-normal">
                Confirm new password
              </Label>
              <InputGroup className={inputClass}>
                <InputGroupInput
                  id="confirm"
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Type it again"
                  minLength={8}
                  onChange={() => react("type")}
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
                Saving
              </>
            ) : (
              "Save new password"
            )}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}
