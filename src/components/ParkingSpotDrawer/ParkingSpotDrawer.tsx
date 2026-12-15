"use client";

import { AnimatePresence } from "motion/react";
import { useState } from "react";

import type { ParkingSpot } from "@/src/lib/api/parkings";
import { useLatestFullness } from "@/src/lib/hooks/useLatestFullness";
import { ParkingSpotMainView } from "@/src/components/ParkingSpotDrawer/ParkingSpotViews/ParkingSpotMainView";
import { useStore } from "@/src/lib/zustand/store";
import { ParkingSpotContributeView } from "@/src/components/ParkingSpotDrawer/ParkingSpotViews/ParkingSpotContributeView";
import { useMediaQuery } from "@/src/hooks/useMediaQuery";
import { Drawer, DrawerContent } from "@/src/components/ui/drawer";

const SNAP_POINTS = [0.5, 1];

type Props = {
  parking?: ParkingSpot;
  onClose: () => void;
};

export function ParkingSpotDrawer({ parking, onClose }: Props) {
  const isMobile = useMediaQuery("(max-width: 768px)");
  const latestFullness = useLatestFullness();
  const showContributeView = useStore((state) => state.showContributeView);
  const setShowContributeView = useStore(
    (state) => state.setShowContributeView,
  );
  const setHasTransitioned = useStore((state) => state.setHasTransitioned);

  const [snapPoint, setSnapPoint] = useState<number | string | null>(
    SNAP_POINTS[0],
  );

  // Keep the last spot rendered while the drawer animates closed.
  const [shownParking, setShownParking] = useState(parking);
  if (parking && parking !== shownParking) {
    setShownParking(parking);
  }

  return (
    <Drawer
      open={!!parking}
      onOpenChange={(open) => !open && onClose()}
      onAnimationEnd={(open) => {
        if (!open) {
          setSnapPoint(SNAP_POINTS[0]);
          setShowContributeView(false);
          setHasTransitioned(false);
        }
      }}
      direction={isMobile ? "bottom" : "right"}
      snapPoints={isMobile ? SNAP_POINTS : undefined}
      activeSnapPoint={isMobile ? snapPoint : undefined}
      setActiveSnapPoint={setSnapPoint}
      handleOnly={!isMobile}
    >
      <DrawerContent className="flex flex-col rounded-t-2xl md:rounded-t-none outline-none [&>*:first-child]:my-4">
        {shownParking && (
          <div className="flex flex-col px-8 pb-8 overflow-y-scroll [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <AnimatePresence mode="wait">
              {showContributeView ? (
                <ParkingSpotContributeView parkingId={shownParking.id} />
              ) : (
                <ParkingSpotMainView
                  parking={shownParking}
                  latestFullness={latestFullness.get(shownParking.id)}
                />
              )}
            </AnimatePresence>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
