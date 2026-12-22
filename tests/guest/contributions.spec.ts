import { expect } from "@playwright/test";

import { db } from "@/src/lib/db/drizzle";
import { parking_spot_contributions } from "@/src/lib/db/schema";

import { createContributor, test } from "../setup/db-test-utils";

test("shows guests only the contributor's first name", async ({
  request,
  spots,
}) => {
  const { id } = await createContributor("Alex Privatesurname");
  await db
    .insert(parking_spot_contributions)
    .values({ location_id: spots[0], user_id: id, fullness: 3 });

  const response = await request.get(
    `/api/contributions?location_id=${spots[0]}`,
  );
  const body = await response.text();

  expect(body).not.toContain("Privatesurname");
  expect(body).not.toContain(id);
  expect(JSON.parse(body).contributions).toMatchObject([
    { fullness: 3, isOwner: false, user: { name: "Alex" } },
  ]);
});
