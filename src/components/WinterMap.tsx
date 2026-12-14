"use client";

import type { IControl } from "maplibre-gl";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useControl } from "react-map-gl/maplibre";

import { SnowCrystal } from "@/src/components/SnowCrystal";
import { winterEnd } from "@/src/lib/parking-signs";
import { useStore } from "@/src/lib/zustand/store";

const FLAKE_COUNT = 13;

// Spread deterministically so the snowfall looks the same on every visit.
const FLAKES = Array.from({ length: FLAKE_COUNT }, (_, i) => {
  const duration = 12 + ((i * 5) % 8);
  return {
    left: `${(i * 37.7) % 100}%`,
    size: 9 + ((i * 7) % 5),
    duration: `${duration}s`,
    delay: `-${(i * 1.7) % duration}s`,
    sway: `${6 + (i % 3) * 3}px`,
    swayDuration: `${2.2 + (i % 4) * 0.6}s`,
  };
});

function Snowfall() {
  return (
    <div
      aria-hidden
      data-testid="snowfall"
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden motion-reduce:hidden"
    >
      {FLAKES.map((flake, i) => (
        <span
          key={i}
          className="snow-fall absolute -top-4"
          style={{ left: flake.left, animationDuration: flake.duration, animationDelay: flake.delay }}
        >
          <SnowCrystal
            className="snowflake snow-sway block text-white"
            width={flake.size}
            height={flake.size}
            style={
              {
                "--sway": flake.sway,
                animationDuration: flake.swayDuration,
              } as React.CSSProperties
            }
          />
        </span>
      ))}
    </div>
  );
}

class PortalControl implements IControl {
  private container?: HTMLElement;

  constructor(private onContainer: (container: HTMLElement | null) => void) {}

  onAdd() {
    this.container = document.createElement("div");
    this.container.className = "maplibregl-ctrl maplibregl-ctrl-group relative";
    this.onContainer(this.container);
    return this.container;
  }

  onRemove() {
    this.container?.remove();
    this.onContainer(null);
  }
}

// Keyed by the year winter ends, so a dismissed tip comes back next winter.
const dismissedKey = () => {
  const now = new Date();
  const endYear =
    now.getMonth() + 1 < winterEnd.month ? now.getFullYear() : now.getFullYear() + 1;
  return `winter-tip-dismissed-${endYear}`;
};

function readDismissed() {
  try {
    return localStorage.getItem(dismissedKey()) === "1";
  } catch {
    return false;
  }
}

function writeDismissed() {
  try {
    localStorage.setItem(dismissedKey(), "1");
  } catch {}
}

function WinterControl() {
  const t = useTranslations("MapPage.winter");
  const format = useFormatter();
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [tipOpen, setTipOpen] = useState(() => !readDismissed());

  useControl(() => new PortalControl(setContainer), { position: "bottom-right" });

  const closeTip = () => {
    setTipOpen(false);
    writeDismissed();
  };

  // Opening a spot means the tip has done its job.
  useEffect(
    () =>
      useStore.subscribe((state, previous) => {
        const opened =
          (state.selectedParkingSpotId != null &&
            previous.selectedParkingSpotId == null) ||
          (state.launchParkingSpotId != null &&
            previous.launchParkingSpotId == null);
        if (opened) {
          setTipOpen(false);
          writeDismissed();
        }
      }),
    [],
  );

  if (!container) return null;

  const tip = t("tip", {
    month: format.dateTime(new Date(2000, winterEnd.month - 1, 1), {
      month: "long",
    }),
    day: winterEnd.day,
  });

  return createPortal(
    <>
      <button
        type="button"
        aria-label={t("button")}
        aria-expanded={tipOpen}
        className="text-[#333]"
        onClick={() => (tipOpen ? closeTip() : setTipOpen(true))}
      >
        <SnowCrystal width={24} height={24} className="mx-auto block" />
      </button>
      {tipOpen && (
        <div
          onClick={closeTip}
          className="absolute right-full top-1/2 mr-2 -translate-y-1/2 cursor-pointer whitespace-nowrap rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium text-background shadow-md after:absolute after:left-full after:top-1/2 after:-mt-1 after:border-4 after:border-transparent after:border-l-foreground"
        >
          {tip}
        </div>
      )}
    </>,
    container,
  );
}

export function WinterMap() {
  return (
    <>
      <Snowfall />
      <WinterControl />
    </>
  );
}
