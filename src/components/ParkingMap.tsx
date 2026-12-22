"use client";

import { Motorbike, Pin } from "lucide-react";
import { useTheme } from "next-themes";
import posthog from "posthog-js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  GeolocateControl,
  Map,
  Marker,
  type MapRef,
} from "react-map-gl/maplibre";

import { FullnessRing } from "@/src/components/ParkingSpotDrawer/FullnessRing";
import { ParkingSpotDrawer } from "@/src/components/ParkingSpotDrawer/ParkingSpotDrawer";
import { SearchAddressButton } from "@/src/components/SearchAddressButton";
import { WinterMap } from "@/src/components/WinterMap";
import type { ParkingSpot } from "@/src/lib/api/parkings";
import { useLatestFullness } from "@/src/lib/hooks/useLatestFullness";
import {
  closeSpot,
  openSpot,
  useSelectedSpotId,
} from "@/src/lib/hooks/useSelectedSpotId";
import { isReservedOn } from "@/src/lib/parking-signs";
import { cn } from "@/src/lib/utils";
import { useStore } from "@/src/lib/zustand/store";

import "maplibre-gl/dist/maplibre-gl.css";

export type MarkerCoordinates = {
  latitude: number;
  longitude: number;
};

type Props = {
  parkings: ParkingSpot[];
};

export function ParkingMap({ parkings }: Props) {
  const mapRef = useRef<MapRef>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const { resolvedTheme } = useTheme();
  const latestFullness = useLatestFullness();
  const addressCoordinates = useStore((state) => state.addressCoordinates);
  const selectedSpotId = useSelectedSpotId();

  const selectedSpot = useMemo(
    () =>
      parkings.find((parking) =>
        parking.location_ids.some((id) => id === selectedSpotId),
      ),
    [parkings, selectedSpotId],
  );
  const [linkedSpot] = useState(selectedSpot);
  // Spots opened from the URL wait for the fly-to; marker clicks open at once.
  const [revealedSpotId, setRevealedSpotId] = useState<number | null>(null);

  useEffect(() => {
    if (linkedSpot) {
      posthog.capture("parking_spot_link_opened", { parking: linkedSpot });
    }
  }, [linkedSpot]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapLoaded || !map || !selectedSpot) return;

    const { clientWidth, clientHeight } = map.getContainer();
    const isMobile = window.matchMedia("(max-width: 768px)").matches;
    const drawerWidth = Math.min(clientWidth * 0.75, 384);

    const reveal = () => setRevealedSpotId(selectedSpot.id);
    map.once("moveend", reveal);
    map.flyTo({
      center: [selectedSpot.longitude, selectedSpot.latitude],
      zoom: Math.max(map.getZoom(), 15),
      offset: isMobile ? [0, -clientHeight / 4] : [-drawerWidth / 2, 0],
      duration: 1000,
    });

    return () => {
      map.off("moveend", reveal);
    };
  }, [mapLoaded, selectedSpot]);

  return (
    <div className="relative flex-1 min-h-0">
      <div className="absolute left-1/2 z-10 -translate-x-1/2">
        <SearchAddressButton mapRef={mapRef} />
      </div>
      <Map
        style={{ position: "absolute", inset: 0 }}
        ref={mapRef}
        initialViewState={{
          latitude: 45.5019,
          longitude: -73.5674,
          zoom: 14,
        }}
        mapStyle={
          resolvedTheme === "dark"
            ? "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
            : "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json"
        }
        attributionControl={{
          compact: true,
          customAttribution:
            '<a href="https://donnees.montreal.ca">Ville de Montréal</a> | <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>',
        }}
        onLoad={() => setMapLoaded(true)}
      >
        <GeolocateControl position="bottom-right" />
        {parkings.some(
          (parking) => !isReservedOn(parking.rpa_codes, new Date()),
        ) && <WinterMap />}
        {parkings.map((parking) => {
          const fullness = latestFullness.get(parking.id)?.fullness;

          return (
            <Marker
              key={parking.id}
              latitude={parking.latitude}
              longitude={parking.longitude}
              anchor="bottom"
            >
              <button
                type="button"
                className={cn(
                  "relative flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md hover:bg-accent hover:text-accent-foreground",
                  parking.id === selectedSpot?.id &&
                    parking.id !== revealedSpotId &&
                    "marker-pulse",
                  !isReservedOn(parking.rpa_codes, new Date()) && "opacity-60",
                )}
                onClick={() => {
                  posthog.capture("parking_spot_opened", { id: parking.id });
                  setRevealedSpotId(parking.id);
                  openSpot(parking.id);
                }}
              >
                <Motorbike className="h-4 w-4 text-foreground" />
                {fullness && (
                  <FullnessRing
                    fullness={fullness}
                    size={42}
                    strokeWidth={3.5}
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2"
                  />
                )}
              </button>
            </Marker>
          );
        })}
        {addressCoordinates && (
          <Marker
            latitude={addressCoordinates.latitude}
            longitude={addressCoordinates.longitude}
            anchor="bottom"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md  hover:bg-accent hover:text-accent-foreground">
              <Pin />
            </div>
          </Marker>
        )}
      </Map>
      <ParkingSpotDrawer
        parking={
          selectedSpot?.id === revealedSpotId ? selectedSpot : undefined
        }
        onClose={() => {
          setRevealedSpotId(null);
          closeSpot();
        }}
      />
    </div>
  );
}
