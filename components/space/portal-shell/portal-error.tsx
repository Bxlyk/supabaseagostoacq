"use client";

import { useEffect } from "react";
import { RotateCw, TriangleAlert } from "lucide-react";

/** Error boundary body for seeker and employer routes: a clear message and a retry, never a blank page. */
export function PortalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section role="alert" className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-3xl border border-border bg-card px-6 py-12 text-center lg:mt-16">
      <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <TriangleAlert className="size-6" />
      </span>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold">This page didn&apos;t load</h1>
        <p className="text-muted-foreground">Something went wrong on our side. Try again, and if it keeps happening, message Bria.</p>
      </div>
      <button
        type="button"
        onClick={() => retry()}
        className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
      >
        <RotateCw className="size-4" />
        Try again
      </button>
    </section>
  );
}
