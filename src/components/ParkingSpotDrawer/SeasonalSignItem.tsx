"use client";

import { useFormatter, useTranslations } from "next-intl";

import { SnowCrystal } from "@/src/components/SnowCrystal";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/src/components/ui/item";
import { getSeason, isReservedOn } from "@/src/lib/parking-signs";

const MOTORBIKE_PATH =
  "m18 14-1-3M3 9l6 2a2 2 0 0 1 2-2h2a2 2 0 0 1 1.99 1.81M8 17h3a1 1 0 0 0 1-1 6 6 0 0 1 6-6 1 1 0 0 0 1-1v-.75A5 5 0 0 0 17 5";

// A small drawing of the pole sign: a green P while reserved, a snowflake off-season.
function SignPlate({ reserved }: { reserved: boolean }) {
  const ink = reserved ? "#171717" : "#a3a3a3";

  return (
    <svg viewBox="0 0 30 40" className="h-10 w-[30px] drop-shadow-sm">
      <rect
        x=".75"
        y=".75"
        width="28.5"
        height="38.5"
        rx="4"
        fill={reserved ? "#fff" : "#f4f4f5"}
        stroke={ink}
        strokeWidth="1.5"
      />
      {reserved ? (
        <>
          <circle
            cx="15"
            cy="14.5"
            r="8.5"
            fill="none"
            stroke="#15803d"
            strokeWidth="2"
          />
          <text
            x="15"
            y="19.2"
            textAnchor="middle"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight="700"
            fontSize="12.5"
            fill="#15803d"
          >
            P
          </text>
        </>
      ) : (
        <SnowCrystal x="6" y="5.5" width="18" height="18" color="#64748b" />
      )}
      <g
        transform="translate(8.4 26.5) scale(.55)"
        fill="none"
        stroke={ink}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={MOTORBIKE_PATH} />
        <circle cx="19" cy="17" r="3" />
        <circle cx="5" cy="17" r="3" />
      </g>
    </svg>
  );
}

export function SeasonalSignItem({ rpaCodes }: { rpaCodes: string[] }) {
  const t = useTranslations("MapPage.sign");
  const format = useFormatter();
  const season = getSeason(rpaCodes);

  if (!season) return null;

  const reserved = isReservedOn(rpaCodes, new Date());
  const monthName = (month: number) =>
    format.dateTime(new Date(2000, month - 1, 1), { month: "long" });

  return (
    <Item variant="muted" size="sm" data-testid="seasonal-sign">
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
