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

test("shows the latest fullness report on the marker and in the drawer", async ({
  page,
}) => {
  let latest: { location_id: number; fullness: number; createdAt: string }[] =
    [];
  await page.route("**/api/contributions/latest", (route) =>
    route.fulfill({ json: { latest } }),
  );
  const isSpotContributions = (url: URL) =>
    url.pathname === "/api/contributions" &&
    url.searchParams.has("location_id");

  await page.route(isSpotContributions, (route) => {
    const locationId = Number(
      new URL(route.request().url()).searchParams.get("location_id"),
    );
    return route.fulfill({
      json: {
        contributions: [
          {
            id: 1,
            location_id: locationId,
            user_id: "someone",
            cloudinary_public_id: null,
            cloudinary_url: null,
            fullness: 4,
            description: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            user: { name: "Alex Rider", image: null },
          },
        ],
      },
    });
  });

  await page.goto("/en/map");
  const contributionsRequest = page.waitForRequest((request) =>
    isSpotContributions(new URL(request.url())),
  );
  await page
    .locator(".maplibregl-marker button")
    .first()
    .evaluate((button: HTMLButtonElement) => button.click());
  const spotId = Number(
    new URL((await contributionsRequest).url()).searchParams.get("location_id"),
  );

  await expect(page.getByText("No reports in the last 2 hours")).toBeVisible();
  await expect(
    page.locator(".maplibregl-marker [data-slot=fullness-ring]"),
  ).toHaveCount(0);

  latest = [
    { location_id: spotId, fullness: 4, createdAt: new Date().toISOString() },
  ];
  await page.goto(`/en/map?spotId=${spotId}`);

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Busy").first()).toBeVisible({
    timeout: 15000,
  });
  await expect(dialog.getByText("Busy · Just now")).toBeVisible();
  await expect(dialog.getByText("Alex", { exact: true })).toBeVisible();
  await expect(
    page.locator(".maplibregl-marker [data-slot=fullness-ring]"),
  ).toHaveCount(1);
  await expect(
    dialog.getByRole("button", { name: "Contribute" }),
  ).toBeDisabled();
});
