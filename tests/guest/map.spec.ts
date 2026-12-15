import { test as base, expect } from "@playwright/test";
import { eq } from "drizzle-orm";

import { db } from "@/src/lib/db/drizzle";
import { locations, parkings } from "@/src/lib/db/schema";

const test = base.extend<{ spotId: number }>({
  spotId: async ({}, provide) => {
    const [{ id }] = await db
      .insert(locations)
      .values({ latitude: Math.random(), longitude: Math.random() })
      .returning({ id: locations.id });
    await db
      .insert(parkings)
      .values({ location_id: id, rpa_code: "R-MO", rep_description: "Réel" });

    await provide(id);

    await db.delete(parkings).where(eq(parkings.location_id, id));
    await db.delete(locations).where(eq(locations.id, id));
  },
});

test("loads map page", async ({ page }) => {
  await page.goto("/en/map");

  await expect(
    page.getByRole("button", { name: "Search an address" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Toggle menu" }).click();

  await expect(page.getByRole("dialog")).toBeVisible();

  await expect(page.getByRole("link", { name: "Sign In" })).toBeVisible({
    timeout: 15000,
  });

  await expect(
    page.getByText(
      "Sign in to contribute to the community and share parking spot updates!",
    ),
  ).toBeVisible({ timeout: 15000 });
});

test("opens and closes a shared parking spot link", async ({
  page,
  spotId,
}) => {
  const drawer = page.getByRole("dialog");

  await page.goto(`/en/map?spotId=${spotId}`);
  await expect(drawer.getByText("Motorcycle parking")).toBeVisible({
    timeout: 15000,
  });

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/en\/map$/);
});
