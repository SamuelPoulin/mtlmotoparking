import { and, eq, exists, inArray } from "drizzle-orm";

import { db } from "@/src/lib/db/drizzle";
import { locations, parkings } from "@/src/lib/db/schema";

export const MOTORCYCLE_RPA_CODES = ["R-MO", "R-MT", "R-TN", "OUT-SDX-12"];

export const isActiveMotorcycleSign = and(
  eq(parkings.rep_description, "Réel"),
  inArray(parkings.rpa_code, MOTORCYCLE_RPA_CODES),
);

export async function getParkingSpots() {
  return db
    .select({
      id: locations.id,
      latitude: locations.latitude,
      longitude: locations.longitude,
      address: locations.address,
    })
    .from(locations)
    .where(
      exists(
        db
          .select({ id: parkings.id })
          .from(parkings)
          .where(and(eq(parkings.location_id, locations.id), isActiveMotorcycleSign)),
      ),
    );
}

export type ParkingSpot = Awaited<ReturnType<typeof getParkingSpots>>[number];
