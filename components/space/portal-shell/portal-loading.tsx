import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type ScreenSkeletonKind = "home" | "list" | "board" | "table" | "form" | "detail" | "chat" | "settings" | "resume" | "calendar";

function HeadingSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
  );
}

function StatRow() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-20 rounded-2xl" />
    </div>
  );
}

function ListCards({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-28 rounded-3xl" />
      ))}
    </div>
  );
}

/** Layout-matching skeleton used by every portal and back-office `loading.tsx`. */
export function PortalLoading({
  kind = "home",
  framed = false,
  className,
}: {
  kind?: ScreenSkeletonKind;
  framed?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className={cn("flex flex-col gap-4", framed && "mx-auto w-full max-w-7xl p-4 md:gap-6 md:p-6", className)}
    >
      <span className="sr-only">Loading this page</span>
      <HeadingSkeleton />
      {kind === "home" && (
        <>
          <Skeleton className="h-44 rounded-3xl" />
          <StatRow />
          <ListCards count={2} />
        </>
      )}
      {kind === "list" && (
        <>
          <div className="flex gap-2">
            <Skeleton className="h-11 flex-1 rounded-full" />
            <Skeleton className="size-11 rounded-full" />
          </div>
          <ListCards />
        </>
      )}
      {kind === "board" && (
        <>
          <StatRow />
          <div className="grid gap-3 md:grid-cols-4">
            <Skeleton className="h-64 rounded-3xl" />
            <Skeleton className="hidden h-64 rounded-3xl md:block" />
            <Skeleton className="hidden h-64 rounded-3xl md:block" />
            <Skeleton className="hidden h-64 rounded-3xl md:block" />
          </div>
        </>
      )}
      {kind === "table" && (
        <>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-11 w-48 rounded-full" />
            <Skeleton className="h-11 w-28 rounded-full" />
          </div>
          <Skeleton className="h-72 rounded-3xl" />
        </>
      )}
      {kind === "form" && (
        <>
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-12 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-11 w-36 rounded-full" />
        </>
      )}
      {kind === "detail" && (
        <>
          <Skeleton className="h-40 rounded-3xl" />
          <Skeleton className="h-32 rounded-3xl" />
          <Skeleton className="h-32 rounded-3xl" />
        </>
      )}
      {kind === "chat" && (
        <>
          <Skeleton className="h-[min(28rem,60svh)] rounded-3xl" />
          <Skeleton className="h-12 rounded-full" />
        </>
      )}
      {kind === "settings" && (
        <>
          <Skeleton className="h-56 rounded-3xl" />
          <Skeleton className="h-40 rounded-3xl" />
        </>
      )}
      {kind === "resume" && (
        <>
          <div className="flex gap-2">
            <Skeleton className="h-11 w-28 rounded-full" />
            <Skeleton className="size-11 rounded-full" />
          </div>
          <Skeleton className="h-36 rounded-3xl" />
          <Skeleton className="h-56 rounded-3xl" />
        </>
      )}
      {kind === "calendar" && (
        <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
          <Skeleton className="h-80 rounded-3xl" />
          <Skeleton className="h-80 rounded-3xl" />
        </div>
      )}
    </div>
  );
}
