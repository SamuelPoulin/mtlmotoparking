import { expect } from "@playwright/test";

import { test } from "../setup/db-test-utils";

test("a signed-in rider goes straight to their spot", async ({
  page,
  motorcycleSpot,
}) => {
  const spotPath = `/map?spotId=${motorcycleSpot}`;

  await page.goto(`/fr/sign-in?spotId=${motorcycleSpot}`);

  await expect(page).toHaveURL(`/fr${spotPath}`, { timeout: 15000 });
  await expect(
    page.getByRole("dialog").getByText("Stationnement moto"),
  ).toBeVisible({ timeout: 15000 });
});
