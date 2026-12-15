"use client";

import { useEffect, useMemo } from "react";
import { Layer, Source, useMap } from "react-map-gl/maplibre";
import type {
  ExpressionSpecification,
  MapStyleImageMissingEvent,
} from "maplibre-gl";

import type { ParkingSpot } from "@/src/lib/api/parkings";
import type { SpotFullness } from "@/src/lib/hooks/useLatestFullness";
import { isReservedOn } from "@/src/lib/parking-signs";

export const PARKING_SPOTS_LAYER_ID = "parking-spots";

type Theme = "light" | "dark";

const THEME_COLORS: Record<
  Theme,
  { background: string; border: string; foreground: string }
> = {
  light: { background: "#ffffff", border: "#e5e5e5", foreground: "#0a0a0a" },
  dark: { background: "#0a0a0a", border: "#ffffff1a", foreground: "#fafafa" },
};

// Tailwind's *-500 colours used by FullnessRing, for levels 1 to 5.
const RING_COLORS = ["#00c950", "#00bc7d", "#f0b100", "#ff6900", "#fb2c36"];

// lucide's Motorbike icon (24x24 viewBox).
const MOTORBIKE_PATH =
  "m18 14-1-3 M3 9l6 2a2 2 0 0 1 2-2h2a2 2 0 0 1 1.99 1.81 M8 17h3a1 1 0 0 0 1-1 6 6 0 0 1 6-6 1 1 0 0 0 1-1v-.75A5 5 0 0 0 17 5 M22 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M8 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0";

const SIZE = 48;
const BUTTON_RADIUS = 16;
const RING_WIDTH = 3.5;
const RING_RADIUS = (42 - RING_WIDTH) / 2;
const SELECTED_COLOR = "#3b82f6";

const imageId = (theme: Theme, level: number) =>
  `parking-spot-${theme}-${level}`;
const IMAGE_ID_PATTERN = /^parking-spot-(light|dark)-([0-5])$/;

// Draws the same marker as the old DOM button: a round motorbike button with
// an optional fullness ring (level 0 means no recent report).
function drawMarker(theme: Theme, level: number) {
  const pixelRatio = Math.max(2, Math.ceil(window.devicePixelRatio));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE * pixelRatio;
  const ctx = canvas.getContext("2d")!;
  const colors = THEME_COLORS[theme];
  const center = SIZE / 2;

  ctx.scale(pixelRatio, pixelRatio);

  ctx.save();
  ctx.shadowColor = "rgb(0 0 0 / 0.15)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(center, center, BUTTON_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = colors.background;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(center, center, BUTTON_RADIUS - 0.5, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = colors.border;
  ctx.stroke();

  if (level > 0) {
    const color = RING_COLORS[level - 1];
    ctx.lineWidth = RING_WIDTH;
    ctx.strokeStyle = color;

    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.arc(center, center, RING_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.lineCap = "round";
    ctx.beginPath();
    const start = -Math.PI / 2;
    ctx.arc(
      center,
      center,
      RING_RADIUS,
      start,
      start + (Math.PI * 2 * level) / 5,
    );
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(center - 8, center - 8);
  ctx.scale(16 / 24, 16 / 24);
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colors.foreground;
  ctx.stroke(new Path2D(MOTORBIKE_PATH));
  ctx.restore();

  return {
    image: ctx.getImageData(0, 0, canvas.width, canvas.height),
    pixelRatio,
  };
}

function fullnessToLevel(latest?: SpotFullness) {
  return latest ? Math.min(Math.max(Math.round(latest.fullness), 1), 5) : 0;
}

type Props = {
  parkings: ParkingSpot[];
  latestFullness: Map<number, SpotFullness>;
  selectedSpotId: number | null;
  theme: Theme;
};

export function ParkingSpotsLayer({
  parkings,
  latestFullness,
  selectedSpotId,
  theme,
}: Props) {
  const { current: map } = useMap();

  // Images are drawn on demand, which also restores them after the style
  // reloads (e.g. on theme change).
  useEffect(() => {
    const instance = map?.getMap();
    if (!instance) return;

    const onImageMissing = ({ id }: MapStyleImageMissingEvent) => {
      const match = IMAGE_ID_PATTERN.exec(id);
      if (!match || instance.hasImage(id)) return;

      const { image, pixelRatio } = drawMarker(
        match[1] as Theme,
        Number(match[2]),
      );
      instance.addImage(id, image, { pixelRatio });
    };

    instance.on("styleimagemissing", onImageMissing);
    return () => {
      instance.off("styleimagemissing", onImageMissing);
    };
  }, [map]);

  const data = useMemo(() => {
    const now = new Date();

    return {
      type: "FeatureCollection" as const,
      features: parkings.map((parking) => ({
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [parking.longitude, parking.latitude],
        },
        properties: {
          id: parking.id,
          icon: imageId(theme, fullnessToLevel(latestFullness.get(parking.id))),
          offSeason: !isReservedOn(parking.rpa_codes, now),
        },
      })),
    };
  }, [parkings, latestFullness, theme]);

  const isSelected: ExpressionSpecification = [
    "==",
    ["get", "id"],
    selectedSpotId ?? -1,
  ];

  return (
    <Source id="parking-spots" type="geojson" data={data}>
      <Layer
        id="parking-spots-selected"
        type="circle"
        filter={isSelected}
        paint={{
          "circle-radius": 26,
          "circle-color": SELECTED_COLOR,
          "circle-opacity": 0.3,
          "circle-stroke-width": 2,
          "circle-stroke-color": SELECTED_COLOR,
          "circle-translate": [0, -BUTTON_RADIUS],
        }}
      />
      <Layer
        id={PARKING_SPOTS_LAYER_ID}
        type="symbol"
        layout={{
          "icon-image": ["get", "icon"],
          // Matches the old bottom-anchored marker: the button sits above the point.
          "icon-offset": [0, -BUTTON_RADIUS],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "symbol-sort-key": ["case", isSelected, 1, 0],
        }}
        paint={{
          "icon-opacity": ["case", ["get", "offSeason"], 0.6, 1],
        }}
      />
    </Source>
  );
}
