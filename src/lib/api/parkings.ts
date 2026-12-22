import { and, eq, inArray, sql } from "drizzle-orm";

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
      rpa_codes: sql<string[]>`array_agg(distinct ${parkings.rpa_code})`,
      installed_on: sql<string | null>`min(${parkings.post_execution_date})`,
      // Compared as ISO text because casting an invalid date throws.
      is_new: sql<boolean>`coalesce(min(${parkings.post_execution_date}) > to_char(current_date - 90, 'YYYY-MM-DD'), false)`,
    })
    .from(locations)
    .innerJoin(
      parkings,
      and(eq(parkings.location_id, locations.id), isActiveMotorcycleSign),
    )
    .groupBy(locations.id);
}

export async function getSpotRpaCodes(locationId: number) {
  const rows = await db
    .selectDistinct({ rpa_code: parkings.rpa_code })
    .from(parkings)
    .where(and(eq(parkings.location_id, locationId), isActiveMotorcycleSign));

  return rows.flatMap((row) => (row.rpa_code ? [row.rpa_code] : []));
}

export type ParkingSpot = Awaited<ReturnType<typeof getParkingSpots>>[number];
