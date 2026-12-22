import { expect, type BrowserContext, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { db } from "@/src/lib/db/drizzle";
import { parking_spot_contributions, session, user } from "@/src/lib/db/schema";

import { testAuth } from "../setup/auth-test-utils";
import { listAssets, seedAssets } from "../setup/cloudinary-test-utils";
import {
  createContributor,
  getContributions,
  test,
} from "../setup/db-test-utils";

// Each test signs in as its own throwaway user, not the shared one.
test.use({ storageState: { cookies: [], origins: [] } });

const ROOT = "community-parking-spot-picture";
const DAY_MS = 24 * 60 * 60 * 1000;

async function signInTwoDaysAgo(context: BrowserContext, userId: string) {
  const { test: helpers } = await testAuth.$context;
  await context.addCookies(
    await helpers.getCookies({ userId, domain: "localhost" }),
  );
  await db
    .update(session)
    .set({ createdAt: new Date(Date.now() - 2 * DAY_MS) })
    .where(eq(session.userId, userId));
}

async function deleteAccount(page: Page) {
  await page.goto("/en/settings");
  // The name comes from the client-side session, so the page is interactive.
  await expect(page.getByText("Throwaway User")).toBeVisible();
  await page.getByRole("button", { name: "Delete Account" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete", exact: true })
    .click();
}

async function userExists(userId: string) {
  return (await db.$count(user, eq(user.id, userId))) === 1;
}

test("deletes the account, contributions and photos of an old session", async ({
  context,
  page,
  spots,
}) => {
  const { id } = await createContributor();
  await signInTwoDaysAgo(context, id);

  const contributedAt = new Date("2026-02-25T12:00:00Z");
  const own = [`${ROOT}/${id}/saved`, `${ROOT}/${id}/never-saved`];
  const legacy = `legacy-${id}`;
  const unrelated = [`${ROOT}/${id}2/neighbour`, `logo-${id}`];

  await seedAssets([
    ...[...own, unrelated[0]].map((public_id) => ({ public_id })),
    { public_id: legacy, created_at: "2026-02-25T11:59:55Z" },
    { public_id: unrelated[1], created_at: "2025-06-01T00:00:00Z" },
  ]);
  await db.insert(parking_spot_contributions).values(
    [own[0], legacy, unrelated[1]].map((cloudinary_public_id) => ({
      location_id: spots[0],
      user_id: id,
      fullness: 3,
      cloudinary_public_id,
      createdAt: contributedAt,
    })),
  );

  await deleteAccount(page);

  await expect(page.getByText("Account deleted successfully")).toBeVisible();
  expect(await userExists(id)).toBe(false);
  expect(await getContributions(id)).toEqual([]);

  const remaining = await listAssets();
  expect(remaining).toEqual(expect.arrayContaining(unrelated));
  for (const publicId of [...own, legacy]) {
    expect(remaining).not.toContain(publicId);
  }
});

test("keeps the account when Cloudinary fails to delete the photos", async ({
  context,
  page,
  spots,
}) => {
  const { id } = await createContributor();
  await signInTwoDaysAgo(context, id);
  await seedAssets([{ public_id: `${ROOT}/${id}/stuck`, undeletable: true }]);
  await db
    .insert(parking_spot_contributions)
    .values({ location_id: spots[0], user_id: id, fullness: 3 });

  await deleteAccount(page);

  await expect(
    page.getByText("Failed to delete account. Please try again."),
  ).toBeVisible();
  expect(await userExists(id)).toBe(true);
  expect(await getContributions(id)).toHaveLength(1);
});
