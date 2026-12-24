"use client";

import { PortalError } from "@/components/space/portal-shell/portal-error";

export default function SeekerError({ error, retry }: { error: unknown; retry: () => void }) {
  return <PortalError error={error} retry={retry} />;
}
