import { and, count, eq, gt, inArray, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import { db } from "@/src/lib/db/drizzle";
import { locations, parkings } from "@/src/lib/db/schema";

export const MOTORCYCLE_RPA_CODES = ["R-MO", "R-MT", "R-TN", "OUT-SDX-12"];

export const isActiveMotorcycleSign = and(
  eq(parkings.rep_description, "Réel"),
  inArray(parkings.rpa_code, MOTORCYCLE_RPA_CODES),
);

export const zoneId = sql<number>`coalesce(${locations.zone_location_id}, ${locations.id})`;

export const zoneLocationIds = (locationId: number) =>
  db
    .select({ id: locations.id })
    .from(locations)
    .where(
      eq(
        zoneId,
        db
          .select({ id: zoneId })
          .from(locations)
          .where(eq(locations.id, locationId)),
      ),
    );

const midpoint = (column: AnyPgColumn) => {
  const signed = sql`filter (where ${parkings.id} is not null)`;
  return sql<number>`round(((min(${column}) ${signed} + max(${column}) ${signed}) / 2)::numeric, 6)::float8`;
};

export const parkingSpots = db
  .select({
    id: zoneId.as("zone_id"),
    location_ids: sql<number[]>`array_agg(distinct ${locations.id})`.as(
      "location_ids",
    ),
    latitude: midpoint(locations.latitude).as("latitude"),
    longitude: midpoint(locations.longitude).as("longitude"),
    address: sql<
      string | null
    >`(array_agg(${locations.address} order by ${locations.id}) filter (where ${locations.address} is not null))[1]`.as(
      "address",
    ),
    rpa_codes: sql<
      string[]
    >`array_agg(distinct ${parkings.rpa_code}) filter (where ${parkings.id} is not null)`.as(
      "rpa_codes",
    ),
    installed_on: sql<string | null>`min(${parkings.post_execution_date})`.as(
      "installed_on",
    ),
    // Compared as ISO text because casting an invalid date throws.
    is_new:
      sql<boolean>`coalesce(min(${parkings.post_execution_date}) > to_char(current_date - 90, 'YYYY-MM-DD'), false)`.as(
        "is_new",
      ),
  })
  .from(locations)
  .leftJoin(
    parkings,
    and(eq(parkings.location_id, locations.id), isActiveMotorcycleSign),
  )
  .groupBy(zoneId)
  .having(gt(count(parkings.id), 0))
  .as("parking_spots");

export async function getParkingSpots() {
  return db.select().from(parkingSpots);
}

export async function getSpotRpaCodes(locationId: number) {
  const rows = await db
    .selectDistinct({ rpa_code: parkings.rpa_code })
    .from(parkings)
    .where(
      and(
        inArray(parkings.location_id, zoneLocationIds(locationId)),
        isActiveMotorcycleSign,
      ),
    );

  return rows.flatMap((row) => (row.rpa_code ? [row.rpa_code] : []));
}

export type ParkingSpot = Awaited<ReturnType<typeof getParkingSpots>>[number];
