import { expect } from "@playwright/test";

import { testAuth } from "../setup/auth-test-utils";
import { getDistinctIdOnLoad, test } from "../setup/posthog-test-utils";

test("identifies signed-in users by ID only", async ({
  page,
  posthogEvents,
}) => {
  const session = await page.request.get("/api/auth/get-session");
  const { user } = await session.json();

  await getDistinctIdOnLoad(page, posthogEvents);
  const findIdentify = () =>
    posthogEvents.find(({ event }) => event === "$identify");
  await expect.poll(findIdentify, { timeout: 15000 }).toBeDefined();

  expect(findIdentify()!.properties.distinct_id).toBe(user.id);
  const payload = JSON.stringify(posthogEvents);
  expect(payload).not.toContain(user.email);
  expect(payload).not.toContain(user.name);
});

test("resets identity on sign-out but not on a failed session check", async ({
  context,
  page,
  posthogEvents,
}) => {
  const session = await page.request.get("/api/auth/get-session");
  const { user } = await session.json();

  // Signing out deletes the session, so don't use the one other tests share.
  const { test: authTestUtils } = await testAuth.$context;
  await context.addCookies(
    await authTestUtils.getCookies({ userId: user.id, domain: "localhost" }),
  );

  const loadPage = () => getDistinctIdOnLoad(page, posthogEvents);
  await expect.poll(loadPage, { timeout: 15000 }).toBe(user.id);

  await page.route("**/api/auth/get-session", (route) => route.abort());
  expect(await loadPage()).toBe(user.id);
  expect(await loadPage()).toBe(user.id);
  await page.unroute("**/api/auth/get-session");

  await page.goto("/en");
  await page.getByRole("button", { name: "Toggle menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign In" })).toBeVisible();

  expect(await loadPage()).not.toBe(user.id);
});
