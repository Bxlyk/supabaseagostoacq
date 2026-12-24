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

/**
 * "acq" with the leaf, cropped out of the padded square PNG (artwork sits at about
 * 33-66% across and 46-59% down). Multiply blend drops the white background on tinted headers.
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cn("relative block h-7 w-[72px] shrink-0 overflow-hidden", className)} aria-label="Agosto ACQ" role="img">
      <Image
        src="/brand/acq-mark.png"
        alt=""
        width={218}
        height={218}
        priority
        className="absolute top-[-100px] left-[-72px] max-w-none mix-blend-multiply"
      />
    </span>
  );
}

/**
 * Full "agosto acquisitions · HR Consulting & Talent Strategy" wordmark, cropped like `BrandLogo`
 * (artwork sits at about 18-86% across and 34-62% down).
 */
export function BrandWordmark({ width = 152, className }: { width?: number; className?: string }) {
  const image = Math.round(width / 0.68);
  return (
    <span
      className={cn("relative block shrink-0 overflow-hidden", className)}
      style={{ width, height: Math.round(image * 0.28) }}
      aria-label="Agosto Acquisitions"
      role="img"
    >
      <Image
        src="/brand/agosto-acquisitions-wordmark.png"
        alt=""
        width={image}
        height={image}
        priority
        className="absolute max-w-none mix-blend-multiply"
        style={{ top: -Math.round(image * 0.337), left: -Math.round(image * 0.183) }}
      />
    </span>
  );
}
