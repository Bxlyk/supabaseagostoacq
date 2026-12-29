import { PortalNotFound } from "@/components/space/portal-shell/portal-not-found";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl p-6">
      <PortalNotFound href="/admin" />
    </div>
  );
}
