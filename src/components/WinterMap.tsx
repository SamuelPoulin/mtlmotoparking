"use client";

import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { Popover as PopoverPrimitive } from "radix-ui";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useControl } from "react-map-gl/maplibre";
import Snowfall from "react-snowfall";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/src/components/ui/popover";
import { winterEnd } from "@/src/lib/parking-signs";
import { useStore } from "@/src/lib/zustand/store";

const now = new Date();
const winterEndYear =
  now.getMonth() + 1 < winterEnd.month
    ? now.getFullYear()
    : now.getFullYear() + 1;
const TIP_DISMISSED_KEY = `winter-tip-dismissed-${winterEndYear}`;

export function WinterMap() {
  const t = useTranslations("MapPage.winter");
  const format = useFormatter();
  const [snowflakes] = useState(() => {
    const image = document.createElement("img");
    image.src = "/snowflake.svg";
    return [image];
  });
  const [controlContainer] = useState(() => {
    const div = document.createElement("div");
    div.className = "maplibregl-ctrl maplibregl-ctrl-group";
    return div;
  });
  const [tipOpen, setTipOpen] = useState(
    () => !localStorage.getItem(TIP_DISMISSED_KEY),
  );

  useControl(
    () => ({
      onAdd: () => controlContainer,
      onRemove: () => controlContainer.remove(),
    }),
    { position: "bottom-right" },
  );

  const onTipOpenChange = (open: boolean) => {
    setTipOpen(open);
    if (!open) localStorage.setItem(TIP_DISMISSED_KEY, "1");
  };

  useEffect(
    () =>
      useStore.subscribe(({ launchParkingSpotId }) => {
        if (!launchParkingSpotId) return;
        setTipOpen(false);
        localStorage.setItem(TIP_DISMISSED_KEY, "1");
      }),
    [],
  );

  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-1 overflow-hidden drop-shadow-[0_0_0.8px_rgb(71_85_105/0.95)] motion-reduce:hidden dark:drop-shadow-[0_0_2px_rgb(255_255_255/0.35)]">
        {/* react-snowfall draws at 1x, so draw at 2x and scale down to keep flakes sharp on phones */}
        <div className="size-[200%] origin-top-left scale-50">
          <Snowfall
            images={snowflakes}
            snowflakeCount={13}
            radius={[18, 26]}
            speed={[1.2, 2.4]}
            wind={[-0.6, 0.6]}
            rotationSpeed={[-0.5, 0.5]}
          />
        </div>
      </div>
      {createPortal(
        <Popover open={tipOpen} onOpenChange={onTipOpenChange}>
          <PopoverTrigger aria-label={t("button")}>
            <Image
              src="/snowflake.svg"
              alt=""
              width={24}
              height={24}
              className="mx-auto opacity-80 invert"
            />
          </PopoverTrigger>
          <PopoverContent
            side="left"
            sideOffset={6}
            onClick={() => onTipOpenChange(false)}
            className="w-auto cursor-pointer border-none bg-foreground px-2.5 py-1.5 text-xs font-medium text-background"
          >
            {t("tip", {
              month: format.dateTime(new Date(2000, winterEnd.month - 1), {
                month: "long",
              }),
              day: winterEnd.day,
            })}
            <PopoverPrimitive.Arrow className="fill-foreground" />
          </PopoverContent>
        </Popover>,
        controlContainer,
      )}
    </>
  );
}
