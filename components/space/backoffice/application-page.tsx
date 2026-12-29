import { notFound } from "next/navigation";
import { loadApplicationDetail } from "@/lib/backoffice/application";
import { loadError } from "@/lib/seeker/unavailable";
import { ApplicationDetail } from "@/components/space/backoffice/application-detail";
import { BackOfficePage } from "@/components/space/backoffice/page";
import { LoadError, StatusBadge } from "@/components/space/kit/page";

export async function ApplicationPage({ id, isAdmin, back }: { id: string; isAdmin: boolean; back: { href: string; label: string } }) {
  const { app, error } = await loadApplicationDetail(id, isAdmin);
  if (!app) {
    if (error) return <div className="p-6"><LoadError message={loadError(error, "Could not load this application.")} /></div>;
    notFound();
  }
  return (
    <BackOfficePage title={app.name} back={back} eyebrow={<StatusBadge status={app.status} />} description={`${app.title} at ${app.company}`}>
      <LoadError message={loadError(error, "Could not load every detail of this application.")} />
      <ApplicationDetail key={app.id} app={app} />
    </BackOfficePage>
  );
}
