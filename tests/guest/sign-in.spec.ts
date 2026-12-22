import { expect } from "@playwright/test";

import { test } from "../setup/db-test-utils";

test("signing in from a spot returns to it, even after cancelling", async ({
  page,
  motorcycleSpot,
}) => {
  await page.clock.setFixedTime(new Date("2026-07-15T12:00:00-04:00"));
  await page.route("https://accounts.google.com/**", (route) =>
    route.fulfill({ body: "Google" }),
  );
  const spotPath = `/map?spotId=${motorcycleSpot}`;
  const signInPath = `/fr/sign-in?spotId=${motorcycleSpot}`;

  await page.goto(`/fr${spotPath}`);
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Se connecter" })
    .click({ timeout: 15000 });
  await expect(page).toHaveURL(signInPath, { timeout: 15000 });

  const signInRequest = page.waitForRequest("**/api/auth/sign-in/social");
  await page.getByRole("button", { name: "Continuer avec Google" }).click();
  expect((await signInRequest).postDataJSON()).toMatchObject({
    callbackURL: `/fr${spotPath}`,
    errorCallbackURL: signInPath,
  });

  await page.waitForURL("https://accounts.google.com/**");
  const state = new URL(page.url()).searchParams.get("state");
  await page.goto(
    `/api/auth/callback/google?state=${state}&error=access_denied`,
  );

  await expect(page).toHaveURL(`${signInPath}&error=access_denied`);
  await expect(
    page.getByText("Une erreur est survenue. Veuillez réessayer.").first(),
  ).toBeVisible();

  const retryRequest = page.waitForRequest("**/api/auth/sign-in/social");
  await page.getByRole("button", { name: "Continuer avec Google" }).click();
  expect((await retryRequest).postDataJSON()).toMatchObject({
    callbackURL: `/fr${spotPath}`,
    errorCallbackURL: signInPath,
  });
});
