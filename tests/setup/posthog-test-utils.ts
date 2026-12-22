import { gunzipSync } from "node:zlib";

import { expect, test as base, type Page } from "@playwright/test";

type PostHogEvent = {
  event: string;
  properties: Record<string, unknown> & { distinct_id: string };
};

function parseEvents(body: Buffer): PostHogEvent[] {
  const isGzipped = body[0] === 0x1f && body[1] === 0x8b;
  return JSON.parse((isGzipped ? gunzipSync(body) : body).toString()).batch;
}

// Collects PostHog events and blocks every other external request.
export const test = base.extend<{ posthogEvents: PostHogEvent[] }>({
  // PostHog drops events from automated browsers.
  userAgent: async ({ browser }, provide) => {
    await provide(
      `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()} Safari/537.36`,
    );
  },
  posthogEvents: async ({ page }, provide) => {
    const events: PostHogEvent[] = [];

    await page.addInitScript(() => {
      Object.defineProperties(navigator, {
        webdriver: { value: false },
        userAgentData: { value: undefined },
      });
    });
    await page.route(
      (url) => url.hostname !== "localhost",
      (route) => route.abort(),
    );
    await page.route(`${process.env.NEXT_PUBLIC_POSTHOG_HOST}/**`, (route) => {
      const body = route.request().postDataBuffer();
      if (body && new URL(route.request().url()).pathname === "/e/") {
        events.push(...parseEvents(body));
      }
      return route.fulfill({
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { autocapture_opt_out: false },
      });
    });

    await provide(events);
  },
});

export async function getDistinctIdOnLoad(page: Page, events: PostHogEvent[]) {
  const previousCount = events.length;
  const findPageview = () =>
    events.slice(previousCount).find(({ event }) => event === "$pageview");

  const sessionRequest = page.waitForRequest("**/api/auth/get-session");
  await page.goto("/en");
  await (await sessionRequest).response();
  await expect.poll(findPageview, { timeout: 15000 }).toBeDefined();

  return findPageview()!.properties.distinct_id;
}
