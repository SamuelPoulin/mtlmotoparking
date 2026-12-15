import { test, expect } from "@playwright/test";

test("opens the map from the home page", async ({ page }) => {
  await page.goto("/en");

  await page.getByRole("link", { name: "Open Map" }).click();

  await expect(page).toHaveURL(/\/en\/map$/);
  await expect(
    page.getByRole("button", { name: "Search an address" }),
  ).toBeVisible();
});
