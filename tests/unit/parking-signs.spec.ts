import { expect, test } from "@playwright/test";

import {
  getContributionSeason,
  isContributionSeason,
  isReservedOn,
} from "@/src/lib/parking-signs";

const montrealNoon = (isoDate: string) => new Date(`${isoDate}T12:00:00-05:00`);

test("seasonal signs are reserved on their printed dates only", () => {
  expect(isReservedOn(["R-MT"], montrealNoon("2026-03-31"))).toBe(false);
  expect(isReservedOn(["R-MT"], montrealNoon("2026-04-01"))).toBe(true);
  expect(isReservedOn(["R-MT"], montrealNoon("2026-11-01"))).toBe(true);
  expect(isReservedOn(["R-MT"], montrealNoon("2026-11-02"))).toBe(false);
  expect(isReservedOn(["OUT-SDX-12"], montrealNoon("2026-11-30"))).toBe(true);
  expect(isReservedOn(["OUT-SDX-12"], montrealNoon("2026-12-01"))).toBe(false);
});

test("other signs are reserved all year", () => {
  expect(isReservedOn(["R-MO"], montrealNoon("2026-01-15"))).toBe(true);
  expect(isReservedOn(["R-MT", "R-MO"], montrealNoon("2026-01-15"))).toBe(true);
});

test("seasons follow the Montreal date, not UTC", () => {
  expect(isReservedOn(["R-MT"], new Date("2026-04-01T02:00:00Z"))).toBe(false);
});

test("contributions are open during the riding season only", () => {
  expect(isContributionSeason([], montrealNoon("2026-03-31"))).toBe(false);
  expect(isContributionSeason([], montrealNoon("2026-04-01"))).toBe(true);
  expect(isContributionSeason([], montrealNoon("2026-11-30"))).toBe(true);
  expect(isContributionSeason([], montrealNoon("2026-12-01"))).toBe(false);
  expect(isContributionSeason(["R-MO"], montrealNoon("2026-01-15"))).toBe(false);
});

test("seasonal signs close contributions on their printed dates", () => {
  expect(getContributionSeason(["R-MT"]).end).toEqual({ month: 11, day: 1 });
  expect(isContributionSeason(["R-MT"], montrealNoon("2026-11-01"))).toBe(true);
  expect(isContributionSeason(["R-MT"], montrealNoon("2026-11-02"))).toBe(false);
  expect(isContributionSeason(["R-MT", "R-MO"], montrealNoon("2026-11-15"))).toBe(true);
});
