import { expect, type APIRequestContext } from "@playwright/test";

import {
  addMotorcycleSigns,
  removeMotorcycleSigns,
  test,
} from "../setup/db-test-utils";

function addFavourite(request: APIRequestContext, locationId: number) {
  return request.post("/api/favourites", { data: { location_id: locationId } });
}

async function favouriteIds(request: APIRequestContext) {
  const { favourites } = await (await request.get("/api/favourites")).json();
  return favourites.map(
    (favourite: { location_id: number }) => favourite.location_id,
  );
}

test("a favourite whose sign is removed frees its slot until the sign returns", async ({
  request,
  spots,
}) => {
  const [removed, ...others] = spots;
  const extra = others.pop()!;
  const newestFirst = others.toReversed();

  await addMotorcycleSigns(spots);
  await addMotorcycleSigns([others[0]]);

  for (const spot of [removed, ...others]) {
    expect((await addFavourite(request, spot)).status()).toBe(200);
  }
  expect(await favouriteIds(request)).toEqual([...newestFirst, removed]);

  const overLimit = await addFavourite(request, extra);
  expect(overLimit.status()).toBe(400);
  expect(await overLimit.json()).toMatchObject({ code: "limit_reached" });

  await removeMotorcycleSigns([removed]);
  expect(await favouriteIds(request)).toEqual(newestFirst);
  expect((await addFavourite(request, extra)).status()).toBe(200);

  await addMotorcycleSigns([removed]);
  expect(await favouriteIds(request)).toContain(removed);
});
