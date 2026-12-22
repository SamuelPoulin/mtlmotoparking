import { expect } from "@playwright/test";
import { v2 as cloudinary } from "cloudinary";
import { eq } from "drizzle-orm";

import { db } from "@/src/lib/db/drizzle";
import { parking_spot_contributions, session, user } from "@/src/lib/db/schema";

import { testAuth } from "../setup/auth-test-utils";
import { createContributor, test } from "../setup/db-test-utils";

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

async function deleteAccountFromOldSession(userId: string) {
  const { test: helpers } = await testAuth.$context;
  const headers = await helpers.getAuthHeaders({ userId });
  await db
    .update(session)
    .set({ createdAt: new Date(Date.now() - TWO_DAYS_MS) })
    .where(eq(session.userId, userId));

  return testAuth.api.deleteUser({ body: {}, headers });
}

test("deletes the account only once its photos are gone", async ({ spots }) => {
  const { id } = await createContributor();
  await db
    .insert(parking_spot_contributions)
    .values({ location_id: spots[0], user_id: id, fullness: 3 });

  const countRows = async () => [
    await db.$count(user, eq(user.id, id)),
    await db.$count(
      parking_spot_contributions,
      eq(parking_spot_contributions.user_id, id),
    ),
  ];

  cloudinary.api.delete_resources_by_prefix = async () => {
    throw new Error("Cloudinary is down");
  };
  await expect(deleteAccountFromOldSession(id)).rejects.toThrow();
  expect(await countRows()).toEqual([1, 1]);

  const deletedPrefixes: string[] = [];
  cloudinary.api.delete_resources_by_prefix = async (prefix: string) => {
    deletedPrefixes.push(prefix);
    return {};
  };
  await deleteAccountFromOldSession(id);
  expect(deletedPrefixes).toEqual([`community-parking-spot-picture/${id}/`]);
  expect(await countRows()).toEqual([0, 0]);
});
