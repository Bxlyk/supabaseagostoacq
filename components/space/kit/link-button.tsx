import type { ComponentProps } from "react";
import Link from "next/link";
import type { VariantProps } from "class-variance-authority";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A real link styled as a pill button. */
export function LinkButton({ variant, size, className, ...props }: ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>) {
  return <Link {...props} className={cn(buttonVariants({ variant, size }), "cursor-pointer rounded-full px-4", className)} />;
}
