import Image from "next/image";
import { cn } from "@/lib/utils";

/** The ACQ leaf mark. The source PNG has wide white padding, so it is cropped to a circle. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex size-10 shrink-0 overflow-hidden rounded-full bg-white ring-1 ring-border", className)}>
      <Image src="/brand/acq-mark.png" alt="" fill sizes="64px" className="scale-[2.4] object-contain" />
    </span>
  );
}

/** Phone header wordmark: transparent `acq` + leaf, 32px tall, no clip. */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/acq-wordmark.png"
      alt=""
      width={672}
      height={278}
      data-brand-wordmark
      className={cn("h-8 w-auto overflow-visible object-contain object-left", className)}
      preload
    />
  );
}
