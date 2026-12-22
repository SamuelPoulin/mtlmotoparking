import { expect, test } from "@playwright/test";
import { inArray } from "drizzle-orm";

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

function citySign(
  post: string,
  code: string,
  { north = 0, east = 0 },
): Partial<APIParking> {
  return {
    _id: "1",
    Latitude: (45.5 + north / 111_195).toFixed(6),
    Longitude: (-73.6 + east / 77_937).toFixed(6),
    CODE_RPA: code,
    DESCRIPTION_REP: "Réel",
    POTEAU_ID_POT: post,
    PANNEAU_ID_PAN: post,
    PANNEAU_ID_RPA: code,
  };
}

async function zones() {
  const spots = await getParkingSpots();
  return Promise.all(
    spots.map(async (spot) => {
      const signs = await db
        .select({ post: parkings.post_id })
        .from(parkings)
        .where(inArray(parkings.location_id, spot.location_ids));
      return { ...spot, posts: signs.map(({ post }) => post).sort().join(" ") };
    }),
  );
}

const farAway = [
  citySign("far-mt", "R-MT", { north: 1000 }),
  citySign("far-out", "OUT-SDX-12", { north: 2000 }),
];

test("groups nearby signs with the same code into a zone", async () => {
  stubCityApi([
    citySign("end", "R-MO", { east: 0 }),
    citySign("middle", "R-MO", { east: 20 }),
    citySign("start", "R-MO", { east: 40 }),
    citySign("too-far", "R-MO", { east: 80 }),
    citySign("across-the-street", "R-TN", { north: -10 }),
    ...farAway,
  ]);
  await syncParkings();

  expect((await zones()).map((zone) => zone.posts).sort()).toEqual([
    "across-the-street",
    "end middle start",
    "far-mt",
    "far-out",
    "too-far",
  ]);
});

test("a zone follows its signs as they change", async () => {
  const signs = [
    citySign("end", "R-MO", { east: 0 }),
    citySign("start", "R-MO", { east: 20 }),
    citySign("far-tn", "R-TN", { north: 3000 }),
    ...farAway,
  ];
  const findZone = async (posts: string) =>
    (await zones()).find((zone) => zone.posts === posts)!;

  stubCityApi(signs);
  await syncParkings();
  const original = await findZone("end start");
  const [endId, startId] = original.location_ids;
  expect(original.id).toBe(endId);
  expect(original.longitude).toBeCloseTo(-73.6 + 10 / 77_937, 5);

  // Links to the removed sign still open the zone.
  stubCityApi(signs.filter((sign) => sign.POTEAU_ID_POT !== "start"));
  await syncParkings();
  expect(await findZone("end")).toMatchObject({
    id: endId,
    location_ids: [endId, startId],
    longitude: -73.6,
  });

  stubCityApi(signs.filter((sign) => sign.POTEAU_ID_POT !== "end"));
  await syncParkings();
  expect(await findZone("start")).toMatchObject({
    id: startId,
    location_ids: [startId],
  });
});
