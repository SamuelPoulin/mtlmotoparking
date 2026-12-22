import { expect } from "@playwright/test";

import { rate, test } from "../setup/db-test-utils";

test("re-rating a spot within 2 hours updates the previous rating", async ({
  request,
  spots,
}) => {
  const first = await rate(request, spots[0], 2);
  expect(first.status()).toBe(201);

  const second = await rate(request, spots[0], 4);
  expect(second.status()).toBe(200);
  expect((await second.json()).contribution).toMatchObject({
    id: (await first.json()).contribution.id,
    fullness: 4,
    isOwner: true,
    user_id: expect.any(String),
  });
});
