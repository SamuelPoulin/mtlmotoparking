import { expect } from "@playwright/test";

import { isContributionSeason } from "@/src/lib/parking-signs";

import { USER_EMAIL } from "../setup/auth-test-utils";
import {
  addContributions,
  deleteContributionsByEmail,
  joinZone,
  rate,
  test,
} from "../setup/db-test-utils";

// The hourly spot limit is per user, so these tests can't overlap.
test.describe.configure({ mode: "serial" });
test.beforeEach(() => deleteContributionsByEmail(USER_EMAIL));

// Test spots have no signs, so they follow the general riding season.
const inSeason = isContributionSeason([], new Date());

test("limits ratings to 5 spots per hour", async ({ request, spots }) => {
  test.skip(!inSeason, "Contributions are closed off season");

  const first = await rate(request, spots[0]);
  expect(first.status()).toBe(201);
  for (const spot of spots.slice(1, 5)) {
    expect((await rate(request, spot)).status()).toBe(201);
  }

  const sixth = await rate(request, spots[5]);
  expect(sixth.status()).toBe(429);
  expect(await sixth.json()).toEqual({ error: "spot_limit" });

  const rerated = await rate(request, spots[0], 5);
  expect(rerated.status()).toBe(200);
  expect((await rerated.json()).contribution).toMatchObject({
    id: (await first.json()).contribution.id,
    fullness: 5,
  });
});

test("rejects ratings off season", async ({ request, spots }) => {
  test.skip(inSeason, "Contributions are open in season");

  const response = await rate(request, spots[0]);
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({ error: "off_season" });
});

test("contribution limits count a zone as one spot", async ({
  request,
  spots,
}) => {
  const [main, other, ...elsewhere] = spots;
  await joinZone([main, other]);
  const limits = async (spot: number) =>
    (await request.get(`/api/contributions/check?location_id=${spot}`)).json();

  await addContributions(USER_EMAIL, [
    { location_id: main, cloudinary_public_id: "e2e" },
    { location_id: other },
    ...elsewhere.slice(0, 3).map((location_id) => ({ location_id })),
  ]);
  expect(await limits(elsewhere[3])).toMatchObject({ canContribute: true });

  await addContributions(USER_EMAIL, [{ location_id: elsewhere[3] }]);
  expect(await limits(other)).toMatchObject({
    canContribute: true,
    canAddPhoto: false,
  });

  await deleteContributionsByEmail(USER_EMAIL);
  await addContributions(
    USER_EMAIL,
    [main, ...elsewhere].map((location_id) => ({ location_id })),
  );
  expect(await limits(other)).toMatchObject({ canContribute: true });
});
