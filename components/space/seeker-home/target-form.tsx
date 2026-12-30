"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateSearchPlan } from "@/lib/actions/seeker-tools";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

export function TargetRoleForm({ initial }: { initial: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState(initial ?? "");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-col gap-2 rounded-3xl border border-border bg-card p-4 sm:flex-row sm:items-center"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await updateSearchPlan({ targetTitle: value });
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success("Target role saved.");
          router.refresh();
        });
      }}
    >
      <Input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Operations Analyst"
        aria-label="Target role"
        className="h-11 rounded-full"
      />
      <Button type="submit" disabled={pending} className="h-11 rounded-full">
        Save target
      </Button>
    </form>
  );
}
