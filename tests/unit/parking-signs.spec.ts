import { expect, test } from "@playwright/test";

import {
  getSeason,
  isNewSign,
  isReservedOn,
  isWinter,
  winterEnd,
} from "@/src/lib/parking-signs";

// Noon UTC is morning in Montreal, so these land on the intended Montreal day.
const on = (isoDate: string) => new Date(`${isoDate}T12:00:00Z`);

test.describe("getSeason", () => {
  test("returns null for year-round signs", () => {
    expect(getSeason(["R-MO"])).toBeNull();
    expect(getSeason(["R-TN"])).toBeNull();
  });

  test("returns the window for seasonal signs", () => {
    expect(getSeason(["R-MT"])).toEqual({
      start: { month: 4, day: 1 },
      end: { month: 11, day: 1 },
    });
  });

  test("a year-round sign wins over a seasonal one", () => {
    expect(getSeason(["R-MT", "R-MO"])).toBeNull();
  });

  test("returns null when there are no signs", () => {
    expect(getSeason([])).toBeNull();
  });
});

test.describe("isReservedOn", () => {
  test("year-round spots are always reserved", () => {
    expect(isReservedOn(["R-MO"], on("2026-01-15"))).toBe(true);
  });

  test("R-MT is reserved from April 1 to November 1 inclusive", () => {
    expect(isReservedOn(["R-MT"], on("2026-03-31"))).toBe(false);
    expect(isReservedOn(["R-MT"], on("2026-04-01"))).toBe(true);
    expect(isReservedOn(["R-MT"], on("2026-11-01"))).toBe(true);
    expect(isReservedOn(["R-MT"], on("2026-11-02"))).toBe(false);
  });

  test("OUT-SDX-12 runs until November 30", () => {
    expect(isReservedOn(["OUT-SDX-12"], on("2026-11-30"))).toBe(true);
    expect(isReservedOn(["OUT-SDX-12"], on("2026-12-01"))).toBe(false);
  });

  test("uses the Montreal date, not UTC", () => {
    // 02:00 UTC on April 1 is still March 31 in Montreal.
    expect(isReservedOn(["R-MT"], new Date("2026-04-01T02:00:00Z"))).toBe(
      false,
    );
  });
});

test.describe("isWinter", () => {
  test("is winter only when every seasonal spot is off", () => {
    expect(isWinter(on("2026-11-15"))).toBe(false);
    expect(isWinter(on("2026-12-01"))).toBe(true);
    expect(isWinter(on("2027-03-31"))).toBe(true);
    expect(isWinter(on("2027-04-01"))).toBe(false);
  });

  test("winter ends on April 1", () => {
    expect(winterEnd).toEqual({ month: 4, day: 1 });
  });
});

test.describe("isNewSign", () => {
  test("is new for 90 days after install", () => {
    expect(isNewSign("2026-10-13", on("2026-12-13"))).toBe(true);
    expect(isNewSign("2026-09-01", on("2026-12-13"))).toBe(false);
  });

  test("is not new without a date", () => {
    expect(isNewSign(null, on("2026-12-13"))).toBe(false);
  });
});
