import { EmptyState } from "@/components/space/empty-state-03/empty-state";

export function PortalNotFound({ href }: { href: string }) {
  return (
    <EmptyState
      title="We couldn't find that"
      description="It may have been removed, or the link is wrong."
      action={{ label: "Go back home", href }}
    />
  );
}
