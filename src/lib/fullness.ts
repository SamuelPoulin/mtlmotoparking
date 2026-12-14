export const FULLNESS_LEVELS = [
  "empty",
  "quiet",
  "moderate",
  "busy",
  "full",
] as const;

export type FullnessLevel = (typeof FULLNESS_LEVELS)[number];

export const FULLNESS_MIN = 1;
export const FULLNESS_MAX = FULLNESS_LEVELS.length;

export const FRESHNESS_MS = 2 * 60 * 60 * 1000;

export function fullnessLevel(fullness: number): FullnessLevel {
  const clamped = Math.min(
    Math.max(Math.round(fullness), FULLNESS_MIN),
    FULLNESS_MAX,
  );
  return FULLNESS_LEVELS[clamped - 1];
}

export function isFresh(date: Date | string, now = Date.now()): boolean {
  return now - new Date(date).getTime() < FRESHNESS_MS;
}

export const SPOTS_PER_HOUR_LIMIT = 5;
export const PHOTO_COOLDOWN_MS = 18 * 60 * 60 * 1000;

export type ContributionLimitReason = "photo_limit" | "spot_limit";

export function contributionLimitReason({
  hasPhoto,
  recentPhotoCount,
  recentSpotIds,
  locationId,
}: {
  hasPhoto: boolean;
  recentPhotoCount: number;
  recentSpotIds: number[];
  locationId: number;
}): ContributionLimitReason | null {
  if (hasPhoto && recentPhotoCount >= 1) return "photo_limit";
  if (
    !recentSpotIds.includes(locationId) &&
    recentSpotIds.length >= SPOTS_PER_HOUR_LIMIT
  ) {
    return "spot_limit";
  }
  return null;
}
