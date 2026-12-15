"use client";

import { Pin } from "lucide-react";
import { useTheme } from "next-themes";
import posthog from "posthog-js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  GeolocateControl,
  Map,
  Marker,
  type MapLayerMouseEvent,
  type MapRef,
} from "react-map-gl/maplibre";

import { ParkingSpotDrawer } from "@/src/components/ParkingSpotDrawer/ParkingSpotDrawer";
import {
  PARKING_SPOTS_LAYER_ID,
  ParkingSpotsLayer,
} from "@/src/components/ParkingSpotsLayer";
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
import { useStore } from "@/src/lib/zustand/store";

import "maplibre-gl/dist/maplibre-gl.css";

export type MarkerCoordinates = {
  latitude: number;
  longitude: number;
};

type Props = {
  parkings: ParkingSpot[];
};

const INTERACTIVE_LAYER_IDS = [PARKING_SPOTS_LAYER_ID];

export function ParkingMap({ parkings }: Props) {
  const mapRef = useRef<MapRef>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [hoveringSpot, setHoveringSpot] = useState(false);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";
  const latestFullness = useLatestFullness();
  const addressCoordinates = useStore((state) => state.addressCoordinates);
  const selectedSpotId = useSelectedSpotId();

  const selectedSpot = useMemo(
    () => parkings.find((parking) => parking.id === selectedSpotId),
    [parkings, selectedSpotId],
  );
  const [linkedSpot] = useState(selectedSpot);

  useEffect(() => {
    if (linkedSpot) {
      posthog.capture("parking_spot_link_opened", { parking: linkedSpot });
    }
  }, [linkedSpot]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapLoaded || !map || !selectedSpot) return;

    // Centre the spot in the part of the map the drawer leaves visible.
    const { clientWidth, clientHeight } = map.getContainer();
    const isMobile = window.matchMedia("(max-width: 768px)").matches;
    const drawerWidth = Math.min(clientWidth * 0.75, 384);

    map.flyTo({
      center: [selectedSpot.longitude, selectedSpot.latitude],
      zoom: Math.max(map.getZoom(), 15),
      offset: isMobile ? [0, -clientHeight / 4] : [-drawerWidth / 2, 0],
      duration: 1000,
    });
  }, [mapLoaded, selectedSpot]);

  const handleClick = (event: MapLayerMouseEvent) => {
    const id = event.features?.[0]?.properties?.id;
    if (typeof id !== "number") return;

    posthog.capture("parking_spot_opened", { id });
    openSpot(id);
  };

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
          theme === "dark"
            ? "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
            : "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json"
        }
        attributionControl={{
          compact: true,
          customAttribution:
            '<a href="https://donnees.montreal.ca">Ville de Montréal</a> | <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>',
        }}
        interactiveLayerIds={INTERACTIVE_LAYER_IDS}
        cursor={hoveringSpot ? "pointer" : undefined}
        onMouseEnter={() => setHoveringSpot(true)}
        onMouseLeave={() => setHoveringSpot(false)}
        onClick={handleClick}
        onLoad={() => setMapLoaded(true)}
      >
        <GeolocateControl position="bottom-right" />
        {parkings.some(
          (parking) => !isReservedOn(parking.rpa_codes, new Date()),
        ) && <WinterMap />}
        <ParkingSpotsLayer
          parkings={parkings}
          latestFullness={latestFullness}
          selectedSpotId={selectedSpot?.id ?? null}
          theme={theme}
        />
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
      <ParkingSpotDrawer parking={selectedSpot} onClose={closeSpot} />
    </div>
  );
}
