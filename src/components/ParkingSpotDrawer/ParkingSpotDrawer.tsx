"use client";

import { Motorbike } from "lucide-react";
import { AnimatePresence } from "motion/react";
import posthog from "posthog-js";
import { useEffect, useState } from "react";
import { Marker } from "react-map-gl/maplibre";

import type { ParkingSpot } from "@/src/lib/api/parkings";
import { isReservedOn } from "@/src/lib/parking-signs";
import { cn } from "@/src/lib/utils";
import { FullnessRing } from "@/src/components/ParkingSpotDrawer/FullnessRing";
import type { SpotFullness } from "@/src/lib/hooks/useLatestFullness";
import { ParkingSpotMainView } from "@/src/components/ParkingSpotDrawer/ParkingSpotViews/ParkingSpotMainView";
import { useStore } from "@/src/lib/zustand/store";
import { ParkingSpotContributeView } from "@/src/components/ParkingSpotDrawer/ParkingSpotViews/ParkingSpotContributeView";
import { useMediaQuery } from "@/src/hooks/useMediaQuery";
import { Drawer, DrawerContent } from "@/src/components/ui/drawer";

import "maplibre-gl/dist/maplibre-gl.css";

type Props = {
  parking: ParkingSpot;
  latestFullness?: SpotFullness;
};

export function ParkingSpotDrawer({ parking, latestFullness }: Props) {
  const [delayedOpen, setDelayedOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 768px)");

  const { showContributeView, setShowContributeView, setHasTransitioned } =
    useStore();

  const {
    launchParkingSpotId,
    selectedParkingSpotId,
    setLaunchParkingSpotId,
    setSelectedParkingSpotId,
  } = useStore();

  const handleClose = () => {
    setSelectedParkingSpotId(null);
    setDelayedOpen(false);
    setShowContributeView(false);
    setHasTransitioned(false);
  };

  useEffect(() => {
    if (!launchParkingSpotId || launchParkingSpotId !== parking.id) return;

    const timeoutId = setTimeout(() => {
      setDelayedOpen(true);
      setLaunchParkingSpotId(null);
    }, 1500);

    return () => clearTimeout(timeoutId);
  }, [setDelayedOpen, setLaunchParkingSpotId, launchParkingSpotId, parking]);

  const open = delayedOpen || selectedParkingSpotId === parking.id;

  return (
    <Drawer
      key={parking.id}
      open={open}
      onOpenChange={handleClose}
      direction={isMobile ? "bottom" : "right"}
      snapPoints={isMobile ? [0.5, 1] : undefined}
      handleOnly={!isMobile}
    >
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
            launchParkingSpotId === parking.id && "marker-pulse",
            !isReservedOn(parking.rpa_codes, new Date()) && "opacity-60",
          )}
          onClick={() => {
            posthog.capture("parking_spot_opened", {
              id: parking.id,
            });

            setSelectedParkingSpotId(parking.id);
          }}
        >
          <Motorbike className="h-4 w-4 text-foreground" />
          {latestFullness && (
            <FullnessRing
              fullness={latestFullness.fullness}
              size={42}
              strokeWidth={3.5}
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2"
            />
          )}
        </button>
      </Marker>
      <DrawerContent className="flex flex-col rounded-t-2xl md:rounded-t-none outline-none [&>*:first-child]:my-4">
        <div className="flex flex-col px-8 pb-8 overflow-y-scroll [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <AnimatePresence mode="wait">
            {showContributeView ? (
              <ParkingSpotContributeView parkingId={parking.id} />
            ) : (
              <ParkingSpotMainView
                parking={parking}
                latestFullness={latestFullness}
              />
            )}
          </AnimatePresence>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
