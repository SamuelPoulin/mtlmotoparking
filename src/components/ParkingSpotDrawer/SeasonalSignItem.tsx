"use client";

import { CircleParking, Motorbike } from "lucide-react";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";

import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/src/components/ui/item";
import { getSeason, isReservedOn } from "@/src/lib/parking-signs";
import { cn } from "@/src/lib/utils";

function SignPlate({ reserved }: { reserved: boolean }) {
  return (
    <div
      className={cn(
        "flex h-10 w-[30px] flex-col items-center justify-center gap-0.5 rounded border-[1.5px] shadow-sm",
        reserved
          ? "border-neutral-900 bg-white text-neutral-900"
          : "border-neutral-400 bg-zinc-100 text-neutral-400",
      )}
    >
      {reserved ? (
        <CircleParking className="size-5 text-green-700" />
      ) : (
        <Image
          src="/snowflake.svg"
          alt=""
          width={20}
          height={20}
          className="opacity-50 invert"
        />
      )}
      <Motorbike className="size-3.5" />
    </div>
  );
}

export function SeasonalSignItem({ rpaCodes }: { rpaCodes: string[] }) {
  const t = useTranslations("MapPage.sign");
  const format = useFormatter();
  const season = getSeason(rpaCodes);

  if (!season) return null;

  const reserved = isReservedOn(rpaCodes, new Date());
  const monthName = (month: number) =>
    format.dateTime(new Date(2000, month - 1), { month: "long" });

  return (
    <Item variant="muted" size="sm">
      <ItemMedia>
        <SignPlate reserved={reserved} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{t(reserved ? "reserved" : "notReserved")}</ItemTitle>
        <ItemDescription>
          {t("range", {
            startMonth: monthName(season.start.month),
            startDay: season.start.day,
            endMonth: monthName(season.end.month),
            endDay: season.end.day,
          })}
        </ItemDescription>
      </ItemContent>
    </Item>
  );
}
