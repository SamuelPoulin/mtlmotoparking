import { expect, test } from "@playwright/test";

import { contributionLimitReason, fullnessLevel } from "@/src/lib/fullness";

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

test.describe("contributionLimitReason", () => {
  const base = { recentPhotoCount: 0, recentSpotIds: [], locationId: 7 };

  test("allows a first rating", () => {
    expect(contributionLimitReason({ ...base, hasPhoto: false })).toBeNull();
  });

  test("limits photos per spot without blocking ratings", () => {
    const limited = { ...base, recentPhotoCount: 1 };
    expect(contributionLimitReason({ ...limited, hasPhoto: true })).toBe(
      "photo_limit",
    );
    expect(contributionLimitReason({ ...limited, hasPhoto: false })).toBeNull();
  });

  test("blocks a sixth spot within the hour but allows re-rating one", () => {
    expect(
      contributionLimitReason({
        ...base,
        hasPhoto: false,
        recentSpotIds: [1, 2, 3, 4, 5],
      }),
    ).toBe("spot_limit");
    expect(
      contributionLimitReason({
        ...base,
        hasPhoto: false,
        recentSpotIds: [1, 2, 3, 4, 7],
      }),
    ).toBeNull();
  });
});
