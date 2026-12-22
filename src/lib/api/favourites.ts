import { and, desc, eq, inArray, sql } from "drizzle-orm";

import { parkingSpots, zoneLocationIds } from "@/src/lib/api/parkings";
import { db } from "@/src/lib/db/drizzle";
import {
  parking_favourites,
  type NewParkingFavourite,
} from "@/src/lib/db/schema";

export type FavouriteWithLocation = {
  location_id: number;
  address: string | null;
  latitude: number;
  longitude: number;
  createdAt: Date;
};

// Favourites are kept when the city removes a sign, in case it comes back.
export async function getUserFavourites(
  userId: string,
): Promise<FavouriteWithLocation[]> {
  const createdAt = sql<Date>`max(${parking_favourites.createdAt})`.mapWith(
    parking_favourites.createdAt,
  );

  return db
    .select({
      location_id: parkingSpots.id,
      address: parkingSpots.address,
      latitude: parkingSpots.latitude,
      longitude: parkingSpots.longitude,
      createdAt,
    })
    .from(parking_favourites)
    .innerJoin(
      parkingSpots,
      sql`${parking_favourites.location_id} = any(${parkingSpots.location_ids})`,
    )
    .where(eq(parking_favourites.user_id, userId))
    .groupBy(
      parkingSpots.id,
      parkingSpots.address,
      parkingSpots.latitude,
      parkingSpots.longitude,
    )
    .orderBy(desc(createdAt));
}

export async function getUserFavouriteForLocation(
  userId: string,
  locationId: number,
) {
  const [result] = await db
    .select({
      location_id: parking_favourites.location_id,
      user_id: parking_favourites.user_id,
    })
    .from(parking_favourites)
    .where(
      and(
        eq(parking_favourites.user_id, userId),
        inArray(parking_favourites.location_id, zoneLocationIds(locationId)),
      ),
    );

  return result ?? null;
}

export async function createFavourite(
  data: NewParkingFavourite,
): Promise<void> {
  await db.insert(parking_favourites).values(data).onConflictDoNothing({
    target: [parking_favourites.user_id, parking_favourites.location_id],
  });
}

export async function deleteFavourite(
  userId: string,
  locationId: number,
): Promise<void> {
  await db
    .delete(parking_favourites)
    .where(
      and(
        eq(parking_favourites.user_id, userId),
        inArray(parking_favourites.location_id, zoneLocationIds(locationId)),
      ),
    );
}
