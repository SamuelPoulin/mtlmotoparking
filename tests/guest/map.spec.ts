import { test, expect } from "@playwright/test";

import { getParkingSpots } from "@/src/lib/api/parkings";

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

test("opens and closes a shared parking spot link", async ({ page }) => {
  const [spot] = await getParkingSpots();
  const drawer = page.getByRole("dialog");

  await page.goto(`/en/map?spotId=${spot.id}`);
  await expect(drawer.getByText("Motorcycle parking")).toBeVisible({
    timeout: 15000,
  });

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/en\/map$/);
});

test("opens a parking spot from the map and closes it with back", async ({
  page,
}) => {
  // The map's initial view, and the spot closest to it.
  const center = { latitude: 45.5019, longitude: -73.5674, zoom: 14 };
  const distance = (spot: { latitude: number; longitude: number }) =>
    Math.hypot(
      spot.latitude - center.latitude,
      spot.longitude - center.longitude,
    );
  const [spot] = (await getParkingSpots()).sort(
    (a, b) => distance(a) - distance(b),
  );

  const project = (latitude: number, longitude: number) => {
    const worldSize = 512 * 2 ** center.zoom;
    const sin = Math.sin((latitude * Math.PI) / 180);
    return {
      x: ((longitude + 180) / 360) * worldSize,
      y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * worldSize,
    };
  };
  const origin = project(center.latitude, center.longitude);
  const target = project(spot.latitude, spot.longitude);
  const drawer = page.getByRole("dialog");

  await page.goto("/en/map");
  const map = (await page.locator(".maplibregl-map").boundingBox())!;

  // Retried until the map has loaded; markers sit 16px above their point.
  await expect(async () => {
    await page.mouse.click(
      map.x + map.width / 2 + target.x - origin.x,
      map.y + map.height / 2 + target.y - origin.y - 16,
    );
    await expect(drawer).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await expect(page).toHaveURL(/\?spotId=\d+$/);

  await page.goBack();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/en\/map$/);
});
