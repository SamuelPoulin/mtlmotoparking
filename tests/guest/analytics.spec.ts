import { expect } from "@playwright/test";

import { getDistinctIdOnLoad, test } from "../setup/posthog-test-utils";

test("keeps the same guest identity across page loads", async ({
  page,
  posthogEvents,
}) => {
  const distinctId = await getDistinctIdOnLoad(page, posthogEvents);

  expect(await getDistinctIdOnLoad(page, posthogEvents)).toBe(distinctId);
});

test("tracks address searches without the address", async ({
  page,
  posthogEvents,
}) => {
  const address = "1234 Rue Secrète, Montréal";
  await page.route("https://api.mapbox.com/search/searchbox/v1/**", (route) =>
    route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: {
        suggestions: [
          { mapbox_id: "1", feature_type: "address", full_address: address },
        ],
        features: [{ geometry: { coordinates: [-73.51234, 45.51234] } }],
      },
    }),
  );

  await page.goto("/en/map");
  await page.getByRole("button", { name: "Search an address" }).click();
  await page.getByPlaceholder("Search an address").fill(address);
  await page.getByRole("option", { name: address }).click();

  const findSearchEvent = () =>
    posthogEvents.find(({ event }) => event === "search_suggestion_clicked");
  await expect.poll(findSearchEvent, { timeout: 15000 }).toBeDefined();

  expect(findSearchEvent()!.properties.feature_type).toBe("address");
  expect(JSON.stringify(posthogEvents)).not.toMatch(/Secrète|\.51234/);
});
