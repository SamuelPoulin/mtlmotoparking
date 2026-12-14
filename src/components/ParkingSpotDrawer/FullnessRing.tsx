import {
  FULLNESS_MAX,
  fullnessLevel,
  type FullnessLevel,
} from "@/src/lib/fullness";
import { cn } from "@/src/lib/utils";

const STROKE: Record<FullnessLevel, string> = {
  empty: "stroke-green-500",
  quiet: "stroke-emerald-500",
  moderate: "stroke-yellow-500",
  busy: "stroke-orange-500",
  full: "stroke-red-500",
};

type Props = {
  fullness: number;
  size: number;
  strokeWidth?: number;
  className?: string;
};

export function FullnessRing({
  fullness,
  size,
  strokeWidth = 3,
  className,
}: Props) {
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(fullness, FULLNESS_MAX) / FULLNESS_MAX;
  const stroke = STROKE[fullnessLevel(fullness)];

  return (
    <svg
      data-slot="fullness-ring"
      aria-hidden
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={cn("shrink-0 -rotate-90", className)}
      fill="none"
      strokeWidth={strokeWidth}
    >
      <circle
        cx={center}
        cy={center}
        r={radius}
        className={cn(stroke, "opacity-20")}
      />
      <circle
        cx={center}
        cy={center}
        r={radius}
        className={stroke}
        strokeLinecap="round"
        strokeDasharray={`${circumference * progress} ${circumference}`}
      />
    </svg>
  );
}
