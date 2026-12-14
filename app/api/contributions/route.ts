import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/src/lib/auth";
import {
  createContribution,
  getContributionWithUser,
  getContributionsForLocation,
  getUserFreshRatingWithoutPhoto,
  getContributionLimits,
  updateRating,
} from "@/src/lib/api/contributions";
import { verifyContributionAssetOwnership } from "@/src/lib/api/cloudinary";
import { getSpotRpaCodes } from "@/src/lib/api/parkings";
import { isContributionSeason } from "@/src/lib/parking-signs";
import {
  createContributionSchema,
  DESCRIPTION_MAX_LENGTH,
} from "@/src/lib/validation/contributions";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const locationId = searchParams.get("location_id");

  if (!locationId) {
    return NextResponse.json(
      { error: "Missing location_id parameter" },
      { status: 400 },
    );
  }

  const contributions = await getContributionsForLocation(Number(locationId));

  return NextResponse.json({ contributions });
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = session?.user?.role === "admin";

  try {
    const body = await request.json();
    const parsed = createContributionSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];

      if (!firstIssue) {
        return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
      }

      if (firstIssue.path[0] === "description") {
        return NextResponse.json(
          {
            error: `Description must be ${DESCRIPTION_MAX_LENGTH} characters or less`,
          },
          { status: 400 },
        );
      }

      return NextResponse.json(
        { error: firstIssue.message },
        { status: 400 },
      );
    }

    const {
      location_id,
      cloudinary_public_id,
      cloudinary_url,
      fullness,
      description,
    } = parsed.data;

    const photo =
      cloudinary_public_id && cloudinary_url
        ? { publicId: cloudinary_public_id, url: cloudinary_url }
        : null;
    const hasPhoto = photo !== null;

    if (
      photo &&
      !(await verifyContributionAssetOwnership({
        publicId: photo.publicId,
        expectedOwnerUserId: session.user.id,
        expectedSecureUrl: photo.url,
      }))
    ) {
      return NextResponse.json(
        { error: "Uploaded asset could not be validated" },
        { status: 403 },
      );
    }

    if (!isAdmin) {
      const rpaCodes = await getSpotRpaCodes(location_id);
      if (!isContributionSeason(rpaCodes, new Date())) {
        return NextResponse.json({ error: "off_season" }, { status: 403 });
      }

      const { canRate, canAddPhoto } = await getContributionLimits(
        session.user.id,
        location_id,
      );

      if (!canRate) {
        return NextResponse.json({ error: "spot_limit" }, { status: 429 });
      }
      if (hasPhoto && !canAddPhoto) {
        return NextResponse.json({ error: "photo_limit" }, { status: 429 });
      }
    }

    const previousRating = hasPhoto
      ? null
      : await getUserFreshRatingWithoutPhoto(session.user.id, location_id);

    let contributionId: number;
    if (previousRating) {
      await updateRating(previousRating.id, {
        fullness,
        description: description || null,
      });
      contributionId = previousRating.id;
    } else {
      const contribution = await createContribution({
        location_id,
        user_id: session.user.id,
        cloudinary_public_id: photo?.publicId ?? null,
        cloudinary_url: photo?.url ?? null,
        fullness,
        description: description || null,
      });
      contributionId = contribution.id;
    }

    const contributionWithUser = await getContributionWithUser(contributionId);

    return NextResponse.json(
      { contribution: contributionWithUser },
      { status: previousRating ? 200 : 201 },
    );
  } catch (error) {
    console.error("Error creating contribution:", error);
    return NextResponse.json(
      { error: "Failed to create contribution" },
      { status: 500 },
    );
  }
}
