import { expect, test } from "@playwright/test";

import { syncParkings } from "@/src/lib/api/parking-sync";
import { getParkingSpots, MOTORCYCLE_RPA_CODES } from "@/src/lib/api/parkings";
import { db } from "@/src/lib/db/drizzle";
import { type APIParking, locations, parkings } from "@/src/lib/db/schema";

const realFetch = globalThis.fetch;
const realMapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

test.beforeEach(async () => {
  process.env.NEXT_PUBLIC_MAPBOX_TOKEN = "test";
  await db.delete(parkings);
  await db.delete(locations);
});

test.afterEach(() => {
  globalThis.fetch = realFetch;
  process.env.NEXT_PUBLIC_MAPBOX_TOKEN = realMapboxToken;
});

function stubCityApi(signs: Partial<APIParking>[]) {
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));

    if (url.hostname === "api.mapbox.com") {
      return Response.json({ features: [] });
    }
    if (url.hostname !== "donnees.montreal.ca") {
      throw new Error(`Unexpected request to ${url.hostname}`);
    }

    const records = signs.filter(
      (sign) => sign.CODE_RPA === url.searchParams.get("q"),
    );
    return Response.json({ result: { total: records.length, records } });
  };
}

// Every code needs a sign, otherwise the sync stops before reaching the database.
function citySigns(count: number): Partial<APIParking>[] {
  return Array.from({ length: count }, (_, index) => ({
    _id: String(index + 1),
    Latitude: String(45.5 + index / 1000),
    Longitude: "-73.6",
    CODE_RPA: MOTORCYCLE_RPA_CODES[index % MOTORCYCLE_RPA_CODES.length],
    DESCRIPTION_REP: "Réel",
    DATE_EXECUTION_ACT: "2020-05-14",
    POTEAU_ID_POT: `post-${index}`,
    PANNEAU_ID_PAN: `sign-${index}`,
    PANNEAU_ID_RPA: `rpa-${index}`,
  }));
}

async function spotLatitudes() {
  const spots = await getParkingSpots();
  return spots.map((spot) => spot.latitude).sort();
}

test("keeps signs with an unusable date and skips unusable coordinates", async () => {
  const signs = citySigns(8);
  const today = new Date().toISOString().slice(0, 10);
  signs[0].DATE_EXECUTION_ACT = "";
  signs[1].DATE_EXECUTION_ACT = "2026-02-31";
  signs[2].DATE_EXECUTION_ACT = "unknown";
  signs[3].DATE_EXECUTION_ACT = today;
  signs[5].Latitude = "";
  signs[6].Longitude = "unknown";
  signs[7].Latitude = "95";
  stubCityApi(signs);

  await syncParkings();

  const spots = await getParkingSpots();
  spots.sort((a, b) => a.latitude - b.latitude);
  expect(
    spots.map(({ latitude, installed_on, is_new }) => ({
      latitude,
      installed_on,
      is_new,
    })),
  ).toEqual([
    { latitude: 45.5, installed_on: null, is_new: false },
    { latitude: 45.501, installed_on: null, is_new: false },
    { latitude: 45.502, installed_on: null, is_new: false },
    { latitude: 45.503, installed_on: today, is_new: true },
    { latitude: 45.504, installed_on: "2020-05-14", is_new: false },
  ]);
});

test("the map survives an invalid date that is already stored", async () => {
  const [location] = await db
    .insert(locations)
    .values({ latitude: 45.5, longitude: -73.6 })
    .returning({ id: locations.id });
  await db.insert(parkings).values({
    location_id: location.id,
    rpa_code: "R-MO",
    rep_description: "Réel",
    post_execution_date: "2026-02-31",
  });

  expect(await getParkingSpots()).toHaveLength(1);
});

test("removes signs the city dropped but refuses a truncated response", async () => {
  const signs = citySigns(10);
  stubCityApi(signs);
  await syncParkings();

  stubCityApi(signs.slice(0, 9));
  await syncParkings();
  const latitudes = signs.slice(0, 9).map((sign) => Number(sign.Latitude));
  expect(await spotLatitudes()).toEqual(latitudes);

  // Archived signs still come back, so only the active ones give the truncation away.
  stubCityApi([
    ...signs.slice(0, 4),
    ...signs.slice(4, 9).map((sign) => ({ ...sign, DESCRIPTION_REP: "Archive" })),
  ]);
  await expect(syncParkings()).rejects.toThrow("4 active signs");
  expect(await spotLatitudes()).toEqual(latitudes);
});
