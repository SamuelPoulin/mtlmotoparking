import { test as base, type APIRequestContext } from "@playwright/test";
import { eq, inArray } from "drizzle-orm";

import { db } from "@/src/lib/db/drizzle";
import {
  locations,
  parking_spot_contributions,
  parkings,
  user,
  type NewParkingSpotContribution,
} from "@/src/lib/db/schema";

import { testAuth } from "./auth-test-utils";

// Each test gets its own rows. Deleting a location cascades to its contributions.
export const test = base.extend<{ spots: number[]; motorcycleSpot: number }>({
  spots: async ({}, provide) => {
    const ids = await insertLocations(6);
    await provide(ids);
    await removeMotorcycleSigns(ids);
    await db.delete(locations).where(inArray(locations.id, ids));
  },
  motorcycleSpot: async ({}, provide) => {
    const [id] = await insertLocations(1);
    await addMotorcycleSigns([id]);
    await provide(id);
    await removeMotorcycleSigns([id]);
    await db.delete(locations).where(eq(locations.id, id));
  },
});

async function insertLocations(count: number) {
  const rows = await db
    .insert(locations)
    .values(
      Array.from({ length: count }, () => ({
        latitude: Math.random(),
        longitude: Math.random(),
        address: "E2E test spot",
      })),
    )
    .returning({ id: locations.id });
  return rows.map((row) => row.id);
}

export async function addMotorcycleSigns(locationIds: number[]) {
  await db.insert(parkings).values(
    locationIds.map((location_id) => ({
      location_id,
      rpa_code: "R-MO",
      rep_description: "Réel",
    })),
  );
}

export async function removeMotorcycleSigns(locationIds: number[]) {
  await db.delete(parkings).where(inArray(parkings.location_id, locationIds));
}

export async function joinZone([main, ...others]: number[]) {
  await db
    .update(locations)
    .set({ zone_location_id: main })
    .where(inArray(locations.id, others));
}

export async function addContributions(
  email: string,
  contributions: Omit<NewParkingSpotContribution, "user_id" | "fullness">[],
) {
  const user_id = await getUserId(email);
  await db
    .insert(parking_spot_contributions)
    .values(contributions.map((row) => ({ ...row, user_id, fullness: 3 })));
}

export function rate(
  request: APIRequestContext,
  locationId: number,
  fullness = 3,
) {
  return request.post("/api/contributions", {
    data: { location_id: locationId, fullness },
  });
}

export async function createContributor(name = "Throwaway User") {
  const { test: helpers } = await testAuth.$context;
  return helpers.saveUser(helpers.createUser({ name }));
}

async function getUserId(email: string) {
  const [found] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email));
  if (!found) throw new Error(`No user found for ${email}`);
  return found.id;
}

export async function deleteContributionsByEmail(email: string) {
  await db
    .delete(parking_spot_contributions)
    .where(eq(parking_spot_contributions.user_id, await getUserId(email)));
}
