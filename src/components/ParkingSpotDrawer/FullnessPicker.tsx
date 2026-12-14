"use client";

import { useTranslations } from "next-intl";

import { FullnessRing } from "@/src/components/ParkingSpotDrawer/FullnessRing";
import { FULLNESS_LEVELS } from "@/src/lib/fullness";
import { cn } from "@/src/lib/utils";

type Props = {
  value: number | null;
  onChangeAction: (value: number) => void;
  disabled?: boolean;
};

export function FullnessPicker({ value, onChangeAction, disabled }: Props) {
  const t = useTranslations("MapPage.community");

  return (
    <div
      role="radiogroup"
      aria-label={t("howFull")}
      className="grid grid-cols-[repeat(5,1fr)] gap-1 rounded-lg bg-muted p-1"
    >
      {FULLNESS_LEVELS.map((level, index) => {
        const rating = index + 1;
        const selected = value === rating;

        return (
          <button
            key={level}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChangeAction(rating)}
            className={cn(
              "flex h-16 flex-col items-center justify-start gap-1.5 rounded-md border border-transparent px-2 pt-2.5 text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
              selected
                ? "bg-background text-foreground shadow-sm dark:border-input dark:bg-input/30"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <FullnessRing fullness={rating} size={20} />
            <span className="text-center leading-tight">{t(level)}</span>
          </button>
        );
      })}
    </div>
  );
}
