import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/** Sidebar promo card from Space `sidebar-04`, with the Grab Pro copy replaced by the seeker plan. */
export function PlanPromoCard({
  label,
  title,
  body,
  cta,
  href,
  usage,
}: {
  label: string;
  title: string;
  body: string;
  cta: string;
  href: string;
  usage?: string | null;
}) {
  return (
    <Card className="gap-2 border-none py-4 shadow-none">
      <CardHeader className="flex flex-col items-start gap-1 px-4">
        <p className="num text-[11px] tracking-wide text-muted-foreground uppercase">{label}</p>
        {usage && <p className="num text-xs text-muted-foreground">{usage}</p>}
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
        <CardDescription className="text-sm text-foreground">{body}</CardDescription>
      </CardHeader>
      <CardContent className="px-4">
        <Button nativeButton={false} render={<Link href={href} />} className="h-10 w-full rounded-full">
          {cta}
        </Button>
      </CardContent>
    </Card>
  );
}
