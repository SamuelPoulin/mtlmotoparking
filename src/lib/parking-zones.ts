const MAX_DISTANCE_METERS = 30;
const METERS_PER_DEGREE = 111_195;
const LONGITUDE_SCALE = Math.cos((45.5 * Math.PI) / 180);

export type ZoneSign = {
  locationId: number;
  latitude: number;
  longitude: number;
  code: string;
  arrow: string | null;
};

function distance(a: ZoneSign, b: ZoneSign) {
  return (
    METERS_PER_DEGREE *
    Math.hypot(
      (a.longitude - b.longitude) * LONGITUDE_SCALE,
      a.latitude - b.latitude,
    )
  );
}

function matchesByDistance(from: ZoneSign[], to: ZoneSign[]) {
  return from
    .flatMap((a) =>
      to
        .filter((b) => a !== b && a.code === b.code)
        .map((b) => ({ a, b, meters: distance(a, b) })),
    )
    .filter(({ meters }) => meters <= MAX_DISTANCE_METERS)
    .sort((x, y) => x.meters - y.meters);
}

// Arrows "2" and "3" point into a zone from its opposite ends, "0" points both ways from the middle.
// The code has to match, otherwise signs across the street from each other get paired.
export function groupSignsIntoZones(signs: ZoneSign[]): Set<number>[] {
  const zones = new Map(
    signs.map(({ locationId }) => [locationId, new Set([locationId])]),
  );
  const used = new Set<ZoneSign>();

  const join = (a: ZoneSign, b: ZoneSign) => {
    const zone = new Set([
      ...zones.get(a.locationId)!,
      ...zones.get(b.locationId)!,
    ]);
    zone.forEach((id) => zones.set(id, zone));
  };

  const withArrow = (arrow: string) =>
    signs.filter((sign) => sign.arrow === arrow);

  for (const { a, b } of matchesByDistance(withArrow("2"), withArrow("3"))) {
    if (used.has(a) || used.has(b)) continue;
    used.add(a).add(b);
    join(a, b);
  }

  for (const { a, b } of matchesByDistance(withArrow("0"), signs)) {
    if (used.has(a)) continue;
    used.add(a);
    join(a, b);
  }

  return [...new Set(zones.values())];
}

// Shared links hold the main location's ID, so a zone keeps its main even once that sign is gone.
export function assignMainLocations(
  zones: Set<number>[],
  currentMains: Map<number, number>,
): Map<number, number> {
  const zoneByLocation = new Map(
    zones.flatMap((zone) => [...zone].map((id) => [id, zone] as const)),
  );

  // When a zone splits, the part that still has the main keeps it, otherwise the lowest ID does.
  const zoneByMain = new Map<number, Set<number>>();
  for (const id of [...zoneByLocation.keys()].sort((a, b) => a - b)) {
    const main = currentMains.get(id)!;
    if (main === id || !zoneByMain.has(main)) {
      zoneByMain.set(main, zoneByLocation.get(id)!);
    }
  }

  const mainByZone = new Map(zones.map((zone) => [zone, Math.min(...zone)]));
  for (const main of [...zoneByMain.keys()].sort((a, b) => b - a)) {
    mainByZone.set(zoneByMain.get(main)!, main);
  }

  return new Map(
    [...currentMains].map(([id, main]) => {
      const zone = zoneByLocation.get(id) ?? zoneByMain.get(main);
      return [id, zone ? mainByZone.get(zone)! : main];
    }),
  );
}
