"use client";

import { ChevronDown, Motorbike } from "lucide-react";
import { useTranslations } from "next-intl";

import { FullnessRing } from "@/src/components/ParkingSpotDrawer/FullnessRing";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/src/components/ui/item";
import { fullnessLevel } from "@/src/lib/fullness";
import { cn } from "@/src/lib/utils";
import type { SpotFullness } from "@/src/lib/hooks/useLatestFullness";
import { useRelativeTime } from "@/src/lib/hooks/useRelativeTime";

type Props = {
  latest?: SpotFullness;
  onSelectAction: () => void;
};

export function FullnessStatus({ latest, onSelectAction }: Props) {
  const t = useTranslations("MapPage.community");
  const formatRelativeTime = useRelativeTime();

  const content = latest ? (
    <>
      <ItemMedia className="relative size-9">
        <FullnessRing
          fullness={latest.fullness}
          size={36}
          strokeWidth={3.5}
          className="absolute inset-0"
        />
        <Motorbike className="size-4" />
      </ItemMedia>
      <ItemContent className="gap-0">
        <ItemTitle>{t(fullnessLevel(latest.fullness))}</ItemTitle>
        <ItemDescription>
          {formatRelativeTime(latest.createdAt)}
        </ItemDescription>
      </ItemContent>
    </>
  ) : (
    <ItemContent>
      <ItemDescription>{t("noRecentReports")}</ItemDescription>
    </ItemContent>
  );

  return (
    <Item
      asChild
      variant="outline"
      size="sm"
      className={cn(
        "cursor-pointer text-left hover:bg-accent/50",
        !latest && "border-dashed",
      )}
    >
      <button type="button" onClick={onSelectAction}>
        {content}
        <ItemActions>
          <ChevronDown className="size-4 text-muted-foreground" />
        </ItemActions>
      </button>
    </Item>
  );
}
