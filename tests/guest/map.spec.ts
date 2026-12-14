import { test, expect } from "@playwright/test";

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

test.describe("winter", () => {
  test("shows snowfall and a tip that the snowflake button toggles", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-15T12:00:00-05:00"));
    await page.goto("/en/map");

    const button = page.getByRole("button", { name: "Winter info" });
    const tip = page.getByText("Faded spots return April 1");

    await expect(button).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("snowfall")).toBeAttached();
    await expect(tip).toBeVisible();

    await button.click();
    await expect(tip).toBeHidden();

    await button.click();
    await expect(tip).toBeVisible();

    await tip.click();
    await expect(tip).toBeHidden();
  });

  test("opening a spot closes the tip for the rest of the winter", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-12-15T12:00:00-05:00"));
    await page.goto("/en/map");

    const tip = page.getByText("Faded spots return April 1");
    await expect(tip).toBeVisible({ timeout: 15000 });

    const { width } = page.viewportSize()!;
    const markerCenters = await page
      .locator(".maplibregl-marker button")
      .evaluateAll((markers) =>
        markers.map((marker) => {
          const box = marker.getBoundingClientRect();
          return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        }),
      );
    const onScreen = markerCenters.find(
      ({ x, y }) => x > 40 && x < width - 40 && y > 200 && y < 500,
    )!;
    await page.mouse.click(onScreen.x, onScreen.y);
    await expect(tip).toBeHidden();

    await page.reload();
    await expect(
      page.getByRole("button", { name: "Winter info" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(tip).toBeHidden();
  });

  test("stays hidden in summer", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-07-15T12:00:00-04:00"));
    await page.goto("/en/map");

    await expect(
      page.getByRole("button", { name: "Search an address" }),
    ).toBeVisible();
    await expect(page.locator(".maplibregl-ctrl-geolocate")).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByRole("button", { name: "Winter info" })).toHaveCount(0);
    await expect(page.getByTestId("snowfall")).toHaveCount(0);
  });
});
