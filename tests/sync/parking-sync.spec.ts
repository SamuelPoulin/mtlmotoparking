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
  arrow: string,
  { north = 0, east = 0 },
): Partial<APIParking> {
  return {
    _id: "1",
    Latitude: (45.5 + north / 111_195).toFixed(6),
    Longitude: (-73.6 + east / 77_937).toFixed(6),
    CODE_RPA: code,
    FLECHE_PAN: arrow,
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
  citySign("far-mt", "R-MT", "2", { north: 1000 }),
  citySign("far-tn", "R-TN", "2", { north: 2000 }),
  citySign("far-out", "OUT-SDX-12", "2", { north: 3000 }),
];

test("groups the signs of a zone", async () => {
  stubCityApi([
    citySign("north-end", "R-MO", "2", { east: 0 }),
    citySign("north-start", "R-MO", "3", { east: 25 }),
    // Closer to the signs above than to each other.
    citySign("south-end", "R-TN", "3", { north: -10, east: 0 }),
    citySign("south-start", "R-TN", "2", { north: -10, east: 25 }),
    citySign("next-block", "R-MO", "3", { east: -28 }),
    citySign("end", "R-MT", "2", { north: 500, east: 0 }),
    citySign("middle", "R-MT", "0", { north: 500, east: 12 }),
    citySign("start", "R-MT", "3", { north: 500, east: 24 }),
    citySign("lone-end", "OUT-SDX-12", "2", { north: 700, east: 0 }),
    citySign("lone-middle", "OUT-SDX-12", "0", { north: 700, east: 10 }),
    citySign("same-arrow", "R-MO", "2", { north: 800, east: 0 }),
    citySign("same-arrow-2", "R-MO", "2", { north: 800, east: 10 }),
    citySign("too-far", "R-MO", "3", { north: 800, east: 45 }),
  ]);
  await syncParkings();

  expect((await zones()).map((zone) => zone.posts).sort()).toEqual([
    "end middle start",
    "lone-end lone-middle",
    "next-block",
    "north-end north-start",
    "same-arrow",
    "same-arrow-2",
    "south-end south-start",
    "too-far",
  ]);
});

test("a zone keeps its ID while its signs change", async () => {
  const end = citySign("end", "R-MO", "2", { east: 0 });
  const start = citySign("start", "R-MO", "3", { east: 20 });
  const findZone = async (post: string) =>
    (await zones()).find((zone) => zone.posts.includes(post))!;

  stubCityApi([end, start, ...farAway]);
  await syncParkings();
  const original = await findZone("end start");
  expect(original.location_ids[0]).toBe(original.id);
  expect(original.longitude).toBeCloseTo(-73.6 + 10 / 77_937, 5);

  stubCityApi([start, ...farAway]);
  await syncParkings();
  expect(await findZone("start")).toMatchObject({
    id: original.id,
    location_ids: original.location_ids,
    longitude: Number(start.Longitude),
  });

  stubCityApi([citySign("new-end", "R-MO", "2", { east: 3 }), start, ...farAway]);
  await syncParkings();
  const replaced = await findZone("new-end start");
  expect(replaced.id).toBe(original.id);
  expect(replaced.location_ids).toHaveLength(3);
});

test("merged zones keep the lowest ID, even for locations without a sign", async () => {
  const single = citySign("single", "R-MO", "2", { east: 0 });

  stubCityApi([
    single,
    citySign("end", "R-MT", "2", { east: 40 }),
    citySign("start", "R-MT", "3", { east: 20 }),
    ...farAway,
  ]);
  await syncParkings();
  const before = await zones();
  const kept = before.find((zone) => zone.posts === "single")!;
  const absorbed = before.find((zone) => zone.posts === "end start")!;
  expect(kept.id).toBeLessThan(absorbed.id);

  stubCityApi([
    single,
    citySign("start", "R-MO", "3", { east: 20 }),
    ...farAway,
  ]);
  await syncParkings();
  expect(
    (await zones()).find((zone) => zone.posts === "single start"),
  ).toMatchObject({
    id: kept.id,
    location_ids: [kept.id, ...absorbed.location_ids],
  });
});
