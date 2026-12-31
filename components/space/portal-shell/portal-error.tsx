"use client";

import { Button } from "@/components/ui/button";

export function PortalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-4 rounded-3xl border border-border bg-card p-8">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">This page could not load. Try again, or come back in a moment.</p>
      <Button type="button" onClick={() => retry()} className="min-h-11 rounded-full">
        Try again
      </Button>
    </div>
  );
}
