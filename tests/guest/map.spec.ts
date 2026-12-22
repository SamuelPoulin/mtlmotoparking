import { expect } from "@playwright/test";

import { addMotorcycleSigns, joinZone, test } from "../setup/db-test-utils";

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
  motorcycleSpot,
}) => {
  const drawer = page.getByRole("dialog");

  await page.goto(`/en/map?spotId=${motorcycleSpot}`);
  await expect(drawer.getByText("Motorcycle parking")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator(".marker-pulse")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/en\/map$/);
});

test("a link to another location of a zone opens the zone", async ({
  page,
  spots,
}) => {
  const [main, other] = spots;
  await joinZone([main, other]);
  await addMotorcycleSigns([main]);

  await page.goto(`/en/map?spotId=${other}`);
  await expect(
    page.getByRole("dialog").getByText("Motorcycle parking"),
  ).toBeVisible({ timeout: 15000 });
});
