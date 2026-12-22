import { expect } from "@playwright/test";

import { test } from "../setup/db-test-utils";

test("a signed-in rider goes straight to the return path", async ({
  page,
  motorcycleSpot,
}) => {
  const spotPath = `/map?spotId=${motorcycleSpot}`;

  await page.goto(`/fr/sign-in?returnTo=${encodeURIComponent(spotPath)}`);

  await expect(page).toHaveURL(`/fr${spotPath}`, { timeout: 15000 });
  await expect(
    page.getByRole("dialog").getByText("Stationnement moto"),
  ).toBeVisible({ timeout: 15000 });
});

test("an external return URL is ignored", async ({ page }) => {
  await page.route("https://example.com/**", (route) =>
    route.fulfill({ body: "External" }),
  );

  await page.goto("/en/sign-in?returnTo=https://example.com/map");

  await expect(page).toHaveURL("/en", { timeout: 15000 });
});
