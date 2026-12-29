import { MatchRing } from "@/components/space/seeker-jobs/match-ring";

export function ScoreRing({ value, size = 64, label = "Score" }: { value: number | null; size?: number; label?: string }) {
  if (value == null) {
    return (
      <span className="num flex shrink-0 items-center justify-center rounded-full border-4 border-muted text-xs text-muted-foreground" style={{ width: size, height: size }}>
        —
      </span>
    );
  }
  return (
    <span className="shrink-0">
      <MatchRing value={value} label={label} size={size} stroke={size > 70 ? 8 : 5} className={value >= 75 ? "stroke-mint" : value >= 50 ? "stroke-chart-3" : "stroke-destructive"} />
    </span>
  );
}
