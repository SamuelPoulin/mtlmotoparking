import { clustersDbscan } from "@turf/clusters-dbscan";
import { featureCollection, point } from "@turf/helpers";
import { Cron } from "croner";
import { and, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import pLimit from "p-limit";
import { z } from "zod";

import {
  isActiveMotorcycleSign,
  MOTORCYCLE_RPA_CODES,
} from "@/src/lib/api/parkings";
import { db } from "@/src/lib/db/drizzle";
import { APIParking, locations, parkings } from "@/src/lib/db/schema";

const DATASTORE_URL =
  "https://donnees.montreal.ca/api/3/action/datastore_search";
const RESOURCE_ID = "7f1d4ae9-1a12-46d7-953e-6b9c18c78680";
const MAX_RECORDS_PER_CODE = 1000;
const ZONE_DISTANCE_KM = 0.03;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// The datastore silently ignores `filters` on CODE_RPA, so we full-text search each code and match exactly here.
async function fetchSignsForCode(code: string): Promise<APIParking[]> {
  const params = new URLSearchParams({
    resource_id: RESOURCE_ID,
    q: code,
    limit: String(MAX_RECORDS_PER_CODE),
  });

  const response = await fetch(`${DATASTORE_URL}?${params}`, {
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new Error(`City API responded ${response.status} for ${code}`);
  }

  const { result }: { result: { total: number; records: APIParking[] } } =
    await response.json();

  if (result.total > MAX_RECORDS_PER_CODE) {
    throw new Error(
      `City API matched ${result.total} records for ${code}, more than the ${MAX_RECORDS_PER_CODE} we fetch`,
    );
  }

  const signs = result.records.filter((record) => record.CODE_RPA === code);

  if (signs.length === 0) {
    throw new Error(`City API returned no signs for ${code}`);
  }

  return signs;
}

export async function fetchMontrealParkings(): Promise<APIParking[]> {
  const signs = (
    await Promise.all(MOTORCYCLE_RPA_CODES.map(fetchSignsForCode))
  ).flat();

  if (!signs.some((sign) => sign.DESCRIPTION_REP === "Réel")) {
    throw new Error("City API returned no active motorcycle parking signs");
  }

  return signs;
}

const installedDateSchema = z.iso.date().nullable().catch(null);

// Number("") is 0, so checking for a finite number is not enough.
function isInMontreal(sign: APIParking) {
  const latitude = Number(sign.Latitude);
  const longitude = Number(sign.Longitude);
  return (
    latitude > 45 && latitude < 46 && longitude > -74.5 && longitude < -73
  );
}

const locationKey = (latitude: number, longitude: number) =>
  `${latitude},${longitude}`;

async function upsertAndFetchLocationIds(
  tx: Transaction,
  signs: APIParking[],
) {
  const uniqueLocations = [
    ...new Map(
      signs.map((sign) => {
        const latitude = Number(sign.Latitude);
        const longitude = Number(sign.Longitude);
        return [locationKey(latitude, longitude), { latitude, longitude }];
      }),
    ).values(),
  ];

  await tx.insert(locations).values(uniqueLocations).onConflictDoNothing();

  const rows = await tx
    .select({
      id: locations.id,
      latitude: locations.latitude,
      longitude: locations.longitude,
    })
    .from(locations)
    .where(
      or(
        ...uniqueLocations.map((loc) =>
          and(
            eq(locations.latitude, loc.latitude),
            eq(locations.longitude, loc.longitude),
          ),
        ),
      ),
    );

  return new Map(
    rows.map((row) => [locationKey(row.latitude, row.longitude), row.id]),
  );
}

function normalizeAndDedupeParkings(
  signs: APIParking[],
  locationIdByKey: Map<string, number>,
) {
  const parkingsByKey = new Map<string, typeof parkings.$inferInsert>();

  for (const sign of signs) {
    const location_id = locationIdByKey.get(
      locationKey(Number(sign.Latitude), Number(sign.Longitude)),
    );

    if (location_id == null) continue;

    const parking = {
      source_id: Number(sign._id),
      location_id,
      rpa_code: sign.CODE_RPA,
      rpa_description: sign.DESCRIPTION_RPA,
      rep_description: sign.DESCRIPTION_REP,
      rac_description: sign.DESCRIPTION_RAC,
      cat_description: sign.DESCRIPTION_CAT,
      post_id: sign.POTEAU_ID_POT,
      post_version: sign.POTEAU_VERSION_POT,
      post_conception_date: sign.DATE_CONCEPTION_POT,
      post_execution_date: installedDateSchema.parse(sign.DATE_EXECUTION_ACT),
      sign_id: sign.PANNEAU_ID_PAN,
      sign_rpa_id: sign.PANNEAU_ID_RPA,
      borough: sign.NOM_ARROND,
    };

    const key = [
      location_id,
      parking.post_id ?? "",
      parking.sign_id ?? "",
      parking.sign_rpa_id ?? "",
      parking.rpa_code ?? "",
    ].join("|");

    parkingsByKey.set(key, parking);
  }

  return [...parkingsByKey.values()];
}

async function assertNotTruncated(
  tx: Transaction,
  rows: (typeof parkings.$inferInsert)[],
) {
  const active = rows.filter((row) => row.rep_description === "Réel").length;
  const stored = await tx.$count(parkings, isActiveMotorcycleSign);

  if (active < stored / 2) {
    throw new Error(
      `City API returned ${active} active signs but ${stored} are stored, refusing to sync`,
    );
  }
}

// Signs the city no longer lists are deleted; contributions and favourites live on the location, so they are kept.
async function replaceParkings(
  tx: Transaction,
  rows: (typeof parkings.$inferInsert)[],
) {
  const synced = await tx
    .insert(parkings)
    .values(rows)
    .onConflictDoUpdate({
      target: [
        parkings.location_id,
        parkings.post_id,
        parkings.sign_id,
        parkings.sign_rpa_id,
        parkings.rpa_code,
      ],
      set: {
        source_id: sql`excluded.source_id`,
        rpa_description: sql`excluded.rpa_description`,
        rep_description: sql`excluded.rep_description`,
        rac_description: sql`excluded.rac_description`,
        cat_description: sql`excluded.cat_description`,
        post_version: sql`excluded.post_version`,
        post_conception_date: sql`excluded.post_conception_date`,
        post_execution_date: sql`excluded.post_execution_date`,
        borough: sql`excluded.borough`,
        updatedAt: sql`CURRENT_TIMESTAMP`,
      },
    })
    .returning({ id: parkings.id });

  const removed = await tx
    .delete(parkings)
    .where(
      notInArray(
        parkings.id,
        synced.map((row) => row.id),
      ),
    )
    .returning({ id: parkings.id });

  return removed.length;
}

// A zone is a group of nearby signs with the same code, identified by its lowest location ID.
async function updateZones(tx: Transaction) {
  const signs = await tx
    .selectDistinctOn([locations.id], {
      id: locations.id,
      latitude: locations.latitude,
      longitude: locations.longitude,
      code: parkings.rpa_code,
    })
    .from(locations)
    .innerJoin(
      parkings,
      and(eq(parkings.location_id, locations.id), isActiveMotorcycleSign),
    )
    .orderBy(locations.id, parkings.rpa_code);

  const zones = Object.values(
    Object.groupBy(signs, ({ code }) => code!),
  ).flatMap((group) => {
    const points = group!.map(({ id, latitude, longitude }) =>
      point([longitude, latitude], { id }),
    );
    const { features } = clustersDbscan(
      featureCollection(points),
      ZONE_DISTANCE_KM,
      { minPoints: 1 },
    );
    return Object.values(
      Object.groupBy(features, ({ properties }) => properties.cluster!),
    ).map((zone) => zone!.map(({ properties }) => properties.id));
  });

  for (const ids of zones) {
    await tx
      .update(locations)
      .set({
        zone_location_id: sql`nullif(${Math.min(...ids)}::int, ${locations.id})`,
      })
      .where(inArray(locations.id, ids));
  }

  return zones.length;
}

async function fetchMapboxAddress(
  latitude: number,
  longitude: number,
): Promise<string | null> {
  const accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  if (!accessToken) {
    throw new Error("Missing Mapbox access token");
  }

  const params = new URLSearchParams({
    access_token: accessToken,
    longitude: longitude.toString(),
    latitude: latitude.toString(),
    country: "ca",
    types: "address,street",
  });

  const response = await fetch(
    `https://api.mapbox.com/search/geocode/v6/reverse?${params}`,
    { signal: AbortSignal.timeout(10_000) },
  );

  if (!response.ok) {
    console.error(`Mapbox API error: ${response.status}`);
    return null;
  }

  const data = await response.json();

  return data.features[0]?.properties?.name ?? null;
}

async function fillMissingAddresses() {
  const targets = await db
    .selectDistinct({
      id: locations.id,
      latitude: locations.latitude,
      longitude: locations.longitude,
    })
    .from(locations)
    .innerJoin(parkings, eq(parkings.location_id, locations.id))
    .where(and(isNull(locations.address), isActiveMotorcycleSign));

  const limit = pLimit(4);

  const results = await Promise.all(
    targets.map((loc) =>
      limit(async () => ({
        id: loc.id,
        address: await fetchMapboxAddress(loc.latitude, loc.longitude),
      })),
    ),
  );

  const found = results.filter((result) => result.address);

  if (found.length > 0) {
    const values = found.map(
      ({ id, address }) => sql`(${id}::int, ${address})`,
    );

    await db.execute(sql`
      update ${locations} as l
      set address = v.address, updated_at = now()
      from (values ${sql.join(values, sql`, `)}) as v(id, address)
      where l.id = v.id
    `);
  }

  return found.length;
}

export async function syncParkings() {
  const startedAt = Date.now();
  const fetched = await fetchMontrealParkings();
  const signs = fetched.filter(isInMontreal);

  const { signsSynced, signsRemoved, zones } = await db.transaction(async (tx) => {
    // Overlapping instances upsert the same rows and would deadlock.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('parking-sync'))`,
    );

    const locationIdByKey = await upsertAndFetchLocationIds(tx, signs);
    const rows = normalizeAndDedupeParkings(signs, locationIdByKey);
    await assertNotTruncated(tx, rows);

    return {
      signsSynced: rows.length,
      signsRemoved: await replaceParkings(tx, rows),
      zones: await updateZones(tx),
    };
  });

  const addressesFilled = await fillMissingAddresses();

  console.log(
    `[parking-sync] Synced ${signsSynced} signs in ${zones} zones, skipped ${fetched.length - signs.length} with unusable coordinates, removed ${signsRemoved}, filled ${addressesFilled} addresses in ${Date.now() - startedAt}ms`,
  );
}

// The city refreshes its dataset daily around 00:10 Montreal time.
export function scheduleParkingSync() {
  const job = new Cron(
    "0 1 * * *",
    {
      name: "parking-sync",
      timezone: "America/Toronto",
      protect: true,
      catch: (error) => console.error("[parking-sync] Failed:", error),
    },
    syncParkings,
  );

  void job.trigger();
}
