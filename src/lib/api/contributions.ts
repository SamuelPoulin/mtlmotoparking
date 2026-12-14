import { and, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";

import { db } from "@/src/lib/db/drizzle";
import { FRESHNESS_MS, PHOTO_COOLDOWN_MS } from "@/src/lib/fullness";
import {
  parking_spot_contributions,
  user,
  type NewParkingSpotContribution,
  type ParkingSpotContribution,
} from "@/src/lib/db/schema";

export type ContributionWithUser = ParkingSpotContribution & {
  user: { name: string | null; image: string | null } | null;
};

export async function getContributionsForLocation(
  locationId: number,
): Promise<ContributionWithUser[]> {
  return db
    .select({
      id: parking_spot_contributions.id,
      location_id: parking_spot_contributions.location_id,
      user_id: parking_spot_contributions.user_id,
      cloudinary_public_id: parking_spot_contributions.cloudinary_public_id,
      cloudinary_url: parking_spot_contributions.cloudinary_url,
      fullness: parking_spot_contributions.fullness,
      description: parking_spot_contributions.description,
      createdAt: parking_spot_contributions.createdAt,
      updatedAt: parking_spot_contributions.updatedAt,
      user: {
        name: user.name,
        image: user.image,
      },
    })
    .from(parking_spot_contributions)
    .leftJoin(user, eq(parking_spot_contributions.user_id, user.id))
    .where(
      and(
        eq(parking_spot_contributions.location_id, locationId),
        or(
          isNotNull(parking_spot_contributions.cloudinary_public_id),
          gt(parking_spot_contributions.createdAt, since(FRESHNESS_MS)),
        ),
      ),
    )
    .orderBy(desc(parking_spot_contributions.createdAt))
    .limit(10);
}

function since(ms: number): Date {
  return new Date(Date.now() - ms);
}

export async function getUserPhotoCountForLocationRecently(
  userId: string,
  locationId: number,
): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(parking_spot_contributions)
    .where(
      and(
        eq(parking_spot_contributions.user_id, userId),
        eq(parking_spot_contributions.location_id, locationId),
        isNotNull(parking_spot_contributions.cloudinary_public_id),
        gt(parking_spot_contributions.createdAt, since(PHOTO_COOLDOWN_MS)),
      ),
    );

  return result[0]?.count ?? 0;
}

export async function getUserSpotIdsRatedInLastHour(
  userId: string,
): Promise<number[]> {
  const rows = await db
    .selectDistinct({ locationId: parking_spot_contributions.location_id })
    .from(parking_spot_contributions)
    .where(
      and(
        eq(parking_spot_contributions.user_id, userId),
        gt(parking_spot_contributions.createdAt, since(60 * 60 * 1000)),
      ),
    );

  return rows.map((r) => r.locationId);
}

export async function getUserFreshRatingWithoutPhoto(
  userId: string,
  locationId: number,
): Promise<ParkingSpotContribution | null> {
  const [contribution] = await db
    .select()
    .from(parking_spot_contributions)
    .where(
      and(
        eq(parking_spot_contributions.user_id, userId),
        eq(parking_spot_contributions.location_id, locationId),
        isNull(parking_spot_contributions.cloudinary_public_id),
        gt(parking_spot_contributions.createdAt, since(FRESHNESS_MS)),
      ),
    )
    .orderBy(desc(parking_spot_contributions.createdAt))
    .limit(1);

  return contribution ?? null;
}

export async function updateRating(
  contributionId: number,
  data: { fullness: number; description: string | null },
): Promise<void> {
  await db
    .update(parking_spot_contributions)
    .set({ ...data, createdAt: new Date() })
    .where(eq(parking_spot_contributions.id, contributionId));
}

export type LatestFullness = {
  location_id: number;
  fullness: number;
  createdAt: Date;
};

export async function getLatestFreshFullnessBySpot(): Promise<
  LatestFullness[]
> {
  return db
    .selectDistinctOn([parking_spot_contributions.location_id], {
      location_id: parking_spot_contributions.location_id,
      fullness: parking_spot_contributions.fullness,
      createdAt: parking_spot_contributions.createdAt,
    })
    .from(parking_spot_contributions)
    .where(gt(parking_spot_contributions.createdAt, since(FRESHNESS_MS)))
    .orderBy(
      parking_spot_contributions.location_id,
      desc(parking_spot_contributions.createdAt),
    );
}

export async function createContribution(
  data: NewParkingSpotContribution,
): Promise<ParkingSpotContribution> {
  const [contribution] = await db
    .insert(parking_spot_contributions)
    .values(data)
    .returning();

  return contribution;
}

export async function getContributionWithUser(
  contributionId: number,
): Promise<ContributionWithUser | null> {
  const [result] = await db
    .select({
      id: parking_spot_contributions.id,
      location_id: parking_spot_contributions.location_id,
      user_id: parking_spot_contributions.user_id,
      cloudinary_public_id: parking_spot_contributions.cloudinary_public_id,
      cloudinary_url: parking_spot_contributions.cloudinary_url,
      fullness: parking_spot_contributions.fullness,
      description: parking_spot_contributions.description,
      createdAt: parking_spot_contributions.createdAt,
      updatedAt: parking_spot_contributions.updatedAt,
      user: {
        name: user.name,
        image: user.image,
      },
    })
    .from(parking_spot_contributions)
    .leftJoin(user, eq(parking_spot_contributions.user_id, user.id))
    .where(eq(parking_spot_contributions.id, contributionId));

  return result ?? null;
}

export async function getCloudinaryPublicIdsByUser(
  userId: string,
): Promise<string[]> {
  const contributions = await db
    .select({ publicId: parking_spot_contributions.cloudinary_public_id })
    .from(parking_spot_contributions)
    .where(
      and(
        eq(parking_spot_contributions.user_id, userId),
        isNotNull(parking_spot_contributions.cloudinary_public_id),
      ),
    );

  return contributions.flatMap((c) => (c.publicId ? [c.publicId] : []));
}
