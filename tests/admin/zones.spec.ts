import { expect } from "@playwright/test";

import {
  addMotorcycleSigns,
  joinZone,
  rate,
  test,
} from "../setup/db-test-utils";

test("a report made on one end shows for the whole zone", async ({
  request,
  spots,
}) => {
  const [main, other] = spots;
  await joinZone([main, other]);

  const first = await rate(request, other, 2);
  expect(first.status()).toBe(201);
  const { id } = (await first.json()).contribution;

  const second = await rate(request, main, 4);
  expect(second.status()).toBe(200);
  expect((await second.json()).contribution).toMatchObject({ id, fullness: 4 });

  for (const spot of [main, other]) {
    const response = await request.get(
      `/api/contributions?location_id=${spot}`,
    );
    expect((await response.json()).contributions).toMatchObject([{ id }]);
  }

  const { latest } = await (
    await request.get("/api/contributions/latest")
  ).json();
  expect(latest).toContainEqual(
    expect.objectContaining({ location_id: main, fullness: 4 }),
  );

  const settings = await (await request.get("/api/user/settings")).json();
  expect(settings.contributions).toContainEqual(
    expect.objectContaining({ id, location_id: main }),
  );
});

test("favourites on either end are one favourite", async ({
  request,
  spots,
}) => {
  const [main, other] = spots;
  await addMotorcycleSigns([main, other]);
  const favouriteIds = async () => {
    const { favourites } = await (await request.get("/api/favourites")).json();
    return favourites.map(
      (favourite: { location_id: number }) => favourite.location_id,
    );
  };

  // Both ends were favourited before they became one zone.
  for (const spot of [main, other]) {
    await request.post("/api/favourites", { data: { location_id: spot } });
  }
  expect(await favouriteIds()).toEqual([other, main]);

  await joinZone([main, other]);
  expect(await favouriteIds()).toEqual([main]);

  await request.delete(`/api/favourites/${main}`);
  expect(await favouriteIds()).toEqual([]);

  await request.post("/api/favourites", { data: { location_id: other } });
  expect(await favouriteIds()).toEqual([main]);
});
