"use client";

import { PortalError } from "@/components/space/portal-shell/portal-error";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="p-4 md:p-6">
      <PortalError error={error} retry={retry} />
    </div>
  );
}
