/// <reference types="bun" />

import { describe, expect, test } from "bun:test";

import {
  contributionLimitReason,
  FRESHNESS_MS,
  fullnessLevel,
  isFresh,
} from "@/src/lib/fullness";

describe("fullnessLevel", () => {
  test("maps each rating to its level", () => {
    expect([1, 2, 3, 4, 5].map(fullnessLevel)).toEqual([
      "empty",
      "quiet",
      "moderate",
      "busy",
      "full",
    ]);
  });

  test("clamps out-of-range values", () => {
    expect(fullnessLevel(0)).toBe("empty");
    expect(fullnessLevel(80)).toBe("full");
  });
});

describe("isFresh", () => {
  const now = Date.parse("2026-12-13T12:00:00Z");

  test("is fresh just inside the window", () => {
    expect(isFresh(new Date(now - FRESHNESS_MS + 1000), now)).toBe(true);
  });

  test("is stale at the window edge", () => {
    expect(isFresh(new Date(now - FRESHNESS_MS), now)).toBe(false);
  });

  test("accepts ISO strings", () => {
    expect(isFresh("2026-12-13T11:30:00Z", now)).toBe(true);
  });
});

describe("contributionLimitReason", () => {
  const base = { recentPhotoCount: 0, recentSpotIds: [], locationId: 7 };

  test("allows a first rating", () => {
    expect(contributionLimitReason({ ...base, hasPhoto: false })).toBeNull();
  });

  test("limits photos per spot", () => {
    expect(
      contributionLimitReason({ ...base, hasPhoto: true, recentPhotoCount: 1 }),
    ).toBe("photo_limit");
  });

  test("photo limit does not block a rating without a photo", () => {
    expect(
      contributionLimitReason({
        ...base,
        hasPhoto: false,
        recentPhotoCount: 1,
      }),
    ).toBeNull();
  });

  test("blocks a sixth spot within the hour", () => {
    expect(
      contributionLimitReason({
        ...base,
        hasPhoto: false,
        recentSpotIds: [1, 2, 3, 4, 5],
      }),
    ).toBe("spot_limit");
  });

  test("still allows re-rating a spot already rated this hour", () => {
    expect(
      contributionLimitReason({
        ...base,
        hasPhoto: false,
        recentSpotIds: [1, 2, 3, 4, 7],
      }),
    ).toBeNull();
  });
});
