"use client";

import { Pin } from "lucide-react";
import { useTheme } from "next-themes";
import posthog from "posthog-js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  GeolocateControl,
  Map,
  Marker,
  type MapRef,
} from "react-map-gl/maplibre";

import { ParkingSpotDrawer } from "@/src/components/ParkingSpotDrawer/ParkingSpotDrawer";
import { SearchAddressButton } from "@/src/components/SearchAddressButton";
import { WinterMap } from "@/src/components/WinterMap";
import type { ParkingSpot } from "@/src/lib/api/parkings";
import { isReservedOn } from "@/src/lib/parking-signs";
import { useStore } from "@/src/lib/zustand/store";
import { useLatestFullness } from "@/src/lib/hooks/useLatestFullness";

import "maplibre-gl/dist/maplibre-gl.css";
import { useSearchParams } from "next/navigation";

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
  const searchParams = useSearchParams();
  const { setLaunchParkingSpotId } = useStore();
  const latestFullness = useLatestFullness();

  const searchParkingId = Number(searchParams.get("spotId"));

  const searchParking = useMemo(() => {
    if (!searchParkingId) return null;

    return parkings.find((p) => p.id === searchParkingId);
  }, [searchParkingId, parkings]);

  const { addressCoordinates, flyToParkingSpotId, setFlyToParkingSpotId } =
    useStore();

  useEffect(() => {
    if (!mapLoaded || !flyToParkingSpotId) {
      return;
    }

    const favouriteParking = parkings.find(
      (parking) => parking.id === flyToParkingSpotId,
    );

    if (!favouriteParking) {
      return;
    }

    mapRef.current?.flyTo({
      center: [favouriteParking.longitude, favouriteParking.latitude],
      zoom: 15,
      duration: 1000,
    });

    setLaunchParkingSpotId(favouriteParking.id);
    setFlyToParkingSpotId(null);
  }, [
    mapLoaded,
    flyToParkingSpotId,
    parkings,
    setLaunchParkingSpotId,
    setFlyToParkingSpotId,
  ]);
  useEffect(() => {
    if (!mapLoaded || !searchParking) {
      return;
    }

    posthog.capture("parking_spot_link_opened", {
      parking: searchParking,
    });

    mapRef.current?.flyTo({
      center: [searchParking.longitude, searchParking.latitude],
      zoom: 15,
      duration: 1000,
    });

    setLaunchParkingSpotId(searchParking.id);
  }, [setLaunchParkingSpotId, mapLoaded, searchParking]);

  return (
    <div className="flex-1">
      <div className="absolute flex justify-center w-screen z-10">
        <SearchAddressButton mapRef={mapRef} />
      </div>
      <Map
        style={{ height: "100%" }}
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
        {parkings.map((parking) => (
          <ParkingSpotDrawer
            key={parking.id}
            parking={parking}
            latestFullness={latestFullness.get(parking.id)}
          />
        ))}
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
    </div>
  );
}
