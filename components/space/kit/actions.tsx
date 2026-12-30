"use client";

import { useCallback, useId, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";

type Result = { ok: true } | { ok: false; error: string };

/** Runs a server action with pending state, toasts and a refresh. */
export function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const call = useCallback(
    async <R extends Result>(action: () => Promise<R>, success?: string | ((result: Extract<R, { ok: true }>) => string)): Promise<Extract<R, { ok: true }> | null> => {
      setError(null);
      try {
        const result = await action();
        if (!result.ok) {
          setError(result.error);
          toast.error(result.error);
          return null;
        }
        const ok = result as Extract<R, { ok: true }>;
        if (success) toast.success(typeof success === "function" ? success(ok) : success);
        router.refresh();
        return ok;
      } catch {
        const message = "Something went wrong. Try again.";
        setError(message);
        toast.error(message);
        return null;
      }
    },
    [router],
  );

  const run = useCallback(
    <R extends Result>(
      action: () => Promise<R>,
      options: { success?: string | ((result: Extract<R, { ok: true }>) => string); then?: (result: Extract<R, { ok: true }>) => void } = {},
    ) => {
      startTransition(async () => {
        const result = await call(action, options.success);
        if (result) options.then?.(result);
      });
    },
    [call],
  );

  return { pending, error, run, call, router };
}

export function ActionButton({
  pending,
  children,
  className,
  disabled,
  ...props
}: ComponentProps<typeof Button> & { pending?: boolean }) {
  return (
    <Button type="button" {...props} disabled={disabled || pending} className={cn("cursor-pointer rounded-full px-4", className)}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      className="cursor-pointer rounded-full px-3"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          toast.success("Copied.");
          setTimeout(() => setCopied(false), 1500);
        } catch {
          toast.error("Could not copy.");
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {label}
    </Button>
  );
}

type FieldProps = { label: string; hint?: ReactNode; className?: string };

export function TextField({ label, hint, className, ...props }: FieldProps & ComponentProps<typeof Input>) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={props.id ?? id}>{label}</Label>
      <Input id={id} {...props} className="h-11 rounded-full" />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function AreaField({ label, hint, className, ...props }: FieldProps & ComponentProps<typeof Textarea>) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={props.id ?? id}>{label}</Label>
      <Textarea id={id} rows={4} {...props} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SelectField({
  label,
  hint,
  className,
  options,
  ...props
}: FieldProps & Omit<ComponentProps<typeof NativeSelect>, "className"> & { options: readonly (string | { value: string; label: string })[] }) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={props.id ?? id}>{label}</Label>
      <NativeSelect id={id} {...props} className="w-full [&_select]:h-11 [&_select]:rounded-full">
        {options.map((option) => {
          const o = typeof option === "string" ? { value: option, label: option } : option;
          return (
            <NativeSelectOption key={o.value} value={o.value}>
              {o.label}
            </NativeSelectOption>
          );
        })}
      </NativeSelect>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
