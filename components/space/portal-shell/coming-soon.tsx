import Link from "next/link";
import { Button } from "@/components/ui/button";

export function ComingSoon({
  title,
  description,
  backHref,
}: {
  title: string;
  description: string;
  backHref: string;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-start gap-4 rounded-3xl border border-dashed border-border bg-card p-8">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
      <Button nativeButton={false} render={<Link href={backHref} />} variant="outline" className="rounded-full">
        Back
      </Button>
    </div>
  );
}
