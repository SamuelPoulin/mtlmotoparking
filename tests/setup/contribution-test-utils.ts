import { test as base, type APIRequestContext } from "@playwright/test";
import { eq, inArray } from "drizzle-orm";

import { db } from "@/src/lib/db/drizzle";
import {
  locations,
  parking_spot_contributions,
  user,
} from "@/src/lib/db/schema";

// Gives each test its own spots. Deleting them cascades to their contributions.
export const test = base.extend<{ spots: number[] }>({
  spots: async ({}, provide) => {
    const rows = await db
      .insert(locations)
      .values(
        Array.from({ length: 6 }, () => ({
          latitude: Math.random(),
          longitude: Math.random(),
          address: "E2E test spot",
        })),
      )
      .returning({ id: locations.id });
    const ids = rows.map((row) => row.id);

    await provide(ids);

    await db.delete(locations).where(inArray(locations.id, ids));
  },
});

export function rate(
  request: APIRequestContext,
  locationId: number,
  fullness = 3,
) {
  return request.post("/api/contributions", {
    data: { location_id: locationId, fullness },
  });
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
