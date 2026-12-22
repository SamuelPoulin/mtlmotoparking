import { expect, test } from "@playwright/test";

import { getReturnPath } from "@/src/lib/return-path";

const returnPath = (returnTo: string) =>
  getReturnPath(new URLSearchParams({ returnTo }));

test("keeps paths on this site", () => {
  expect(returnPath("/map?spotId=12")).toBe("/map?spotId=12");
  expect(returnPath("/settings")).toBe("/settings");
});

for (const value of [
  "",
  "https://example.com/map",
  "//example.com",
  "/\\example.com",
  "\\\\example.com",
  "/\t/example.com",
  "/.//example.com",
  "/map/..//example.com",
  "//[",
  "javascript:alert(1)",
  "/sign-in",
  "/sign-in?returnTo=/sign-in",
  "/map/../sign-in",
]) {
  test(`falls back to the homepage for ${JSON.stringify(value)}`, () => {
    expect(returnPath(value)).toBe("/");
  });
}
