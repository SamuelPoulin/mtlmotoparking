import { and, desc, eq, inArray } from "drizzle-orm";

import { isActiveMotorcycleSign } from "@/src/lib/api/parkings";
import { db } from "@/src/lib/db/drizzle";
import {
  locations,
  parking_favourites,
  parkings,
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
const listedFavourites = (userId: string) =>
  and(
    eq(parking_favourites.user_id, userId),
    inArray(
      parking_favourites.location_id,
      db
        .select({ id: parkings.location_id })
        .from(parkings)
        .where(isActiveMotorcycleSign),
    ),
  );

export async function getUserFavourites(
  userId: string,
): Promise<FavouriteWithLocation[]> {
  return db
    .select({
      location_id: parking_favourites.location_id,
      address: locations.address,
      latitude: locations.latitude,
      longitude: locations.longitude,
      createdAt: parking_favourites.createdAt,
    })
    .from(parking_favourites)
    .innerJoin(locations, eq(parking_favourites.location_id, locations.id))
    .where(listedFavourites(userId))
    .orderBy(desc(parking_favourites.createdAt));
}

export async function getUserFavouriteCount(
  userId: string,
): Promise<number> {
  return db.$count(parking_favourites, listedFavourites(userId));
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
        eq(parking_favourites.location_id, locationId),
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
        eq(parking_favourites.location_id, locationId),
      ),
    );
}
