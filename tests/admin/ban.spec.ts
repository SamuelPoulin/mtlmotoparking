import { expect } from "@playwright/test";
import { eq } from "drizzle-orm";

import { db } from "@/src/lib/db/drizzle";
import { parking_spot_contributions, user } from "@/src/lib/db/schema";

import { listAssets, seedAssets } from "../setup/cloudinary-test-utils";
import {
  createContributor,
  getContributions,
  test,
} from "../setup/db-test-utils";

test("bans a contributor from their contribution and removes their photos", async ({
  request,
  spots,
}) => {
  const { id } = await createContributor();
  const photo = `community-parking-spot-picture/${id}/never-saved`;
  await seedAssets([{ public_id: photo }]);
  await db
    .insert(parking_spot_contributions)
    .values({ location_id: spots[0], user_id: id, fullness: 3 });

  const list = await request.get(`/api/contributions?location_id=${spots[0]}`);
  const [contribution] = (await list.json()).contributions;
  expect(contribution.user_id).toBe(id);

  const ban = await request.post("/api/user/ban", {
    data: { userId: contribution.user_id },
  });
  expect(ban.status()).toBe(200);

  const [target] = await db.select().from(user).where(eq(user.id, id));
  expect(target.banned).toBe(true);
  expect(await getContributions(id)).toEqual([]);
  expect(await listAssets()).not.toContain(photo);
});
