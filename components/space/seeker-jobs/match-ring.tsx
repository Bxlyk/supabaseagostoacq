import { cn } from "@/lib/utils";

/** Circular match score, mirrored from Space `progress-05`. */
export function MatchRing({
  value,
  label,
  size = 64,
  stroke = 6,
  className,
}: {
  value: number;
  label: string;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(Math.max(value, 0), 100);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          className={cn("transition-all duration-500 motion-reduce:transition-none", className)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-medium leading-none text-foreground tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}
