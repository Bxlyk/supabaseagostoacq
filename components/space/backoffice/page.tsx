import type { ComponentProps, ReactNode } from "react";
import { PageHeading } from "@/components/space/kit/page";

export function BackOfficePage({ children, ...heading }: Omit<ComponentProps<typeof PageHeading>, "portal"> & { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-4 p-4 md:gap-6 md:p-6">
      <PageHeading {...heading} portal={false} />
      {children}
    </div>
  );
}
