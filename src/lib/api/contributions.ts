import { and, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";

import { getSpotRpaCodes } from "@/src/lib/api/parkings";
import { db } from "@/src/lib/db/drizzle";
import {
  parking_spot_contributions,
  user,
  type NewParkingSpotContribution,
  type ParkingSpotContribution,
} from "@/src/lib/db/schema";
import { isContributionSeason } from "@/src/lib/parking-signs";

const FRESHNESS_MS = 2 * 60 * 60 * 1000;
const PHOTO_COOLDOWN_MS = 18 * 60 * 60 * 1000;
const SPOTS_PER_HOUR_LIMIT = 5;

type Viewer = { id: string; role?: string | null } | undefined;

type ForViewer<T extends { user_id: string }> = Omit<T, "user_id"> & {
  user_id?: string;
  isOwner: boolean;
};

export type ContributionWithUser = ForViewer<
  Omit<ParkingSpotContribution, "cloudinary_public_id"> & {
    user: { name: string | null; image: string | null } | null;
  }
>;

export function toViewerContribution<
  T extends { user_id: string; user: { name: string | null } | null },
>({ user_id, ...contribution }: T, viewer: Viewer): ForViewer<T> {
  return {
    ...contribution,
    user: contribution.user && {
      ...contribution.user,
      name: contribution.user.name?.trim().split(/\s+/)[0] ?? null,
    },
    isOwner: viewer?.id === user_id,
    ...(viewer?.role === "admin" && { user_id }),
  };
}

function selectContributionsWithUser() {
  return db
    .select({
      id: parking_spot_contributions.id,
      location_id: parking_spot_contributions.location_id,
      user_id: parking_spot_contributions.user_id,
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
    .leftJoin(user, eq(parking_spot_contributions.user_id, user.id));
}

export async function getContributionsForLocation(
  locationId: number,
  viewer: Viewer,
): Promise<ContributionWithUser[]> {
  const contributions = await selectContributionsWithUser()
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

  return contributions.map((c) => toViewerContribution(c, viewer));
}

function since(ms: number): Date {
  return new Date(Date.now() - ms);
}

export async function getContributionLimits(
  userId: string,
  locationId: number,
): Promise<{ canRate: boolean; canAddPhoto: boolean }> {
  const [[photos], ratedSpots] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(parking_spot_contributions)
      .where(
        and(
          eq(parking_spot_contributions.user_id, userId),
          eq(parking_spot_contributions.location_id, locationId),
          isNotNull(parking_spot_contributions.cloudinary_public_id),
          gt(parking_spot_contributions.createdAt, since(PHOTO_COOLDOWN_MS)),
        ),
      ),
    db
      .selectDistinct({ locationId: parking_spot_contributions.location_id })
      .from(parking_spot_contributions)
      .where(
        and(
          eq(parking_spot_contributions.user_id, userId),
          gt(parking_spot_contributions.createdAt, since(60 * 60 * 1000)),
        ),
      ),
  ]);

  const canRate =
    ratedSpots.length < SPOTS_PER_HOUR_LIMIT ||
    ratedSpots.some((spot) => spot.locationId === locationId);

  return { canRate, canAddPhoto: canRate && photos.count === 0 };
}

export type ContributionRejection = {
  error: "off_season" | "spot_limit" | "photo_limit";
  status: 403 | 429;
};

export async function getContributionRejection(
  contributor: { id: string; role?: string | null },
  locationId: number,
  { withPhoto }: { withPhoto: boolean },
): Promise<ContributionRejection | null> {
  if (contributor.role === "admin") {
    return null;
  }

  const rpaCodes = await getSpotRpaCodes(locationId);
  if (!isContributionSeason(rpaCodes, new Date())) {
    return { error: "off_season", status: 403 };
  }

  const { canRate, canAddPhoto } = await getContributionLimits(
    contributor.id,
    locationId,
  );

  if (!canRate) {
    return { error: "spot_limit", status: 429 };
  }
  if (withPhoto && !canAddPhoto) {
    return { error: "photo_limit", status: 429 };
  }

  return null;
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
  viewer: Viewer,
): Promise<ContributionWithUser | null> {
  const [result] = await selectContributionsWithUser().where(
    eq(parking_spot_contributions.id, contributionId),
  );

  return result ? toViewerContribution(result, viewer) : null;
}

export async function getContributionsWithPhotoByUser(
  userId: string,
): Promise<ParkingSpotContribution[]> {
  return db
    .select()
    .from(parking_spot_contributions)
    .where(
      and(
        eq(parking_spot_contributions.user_id, userId),
        isNotNull(parking_spot_contributions.cloudinary_public_id),
      ),
    );
}
