import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/src/lib/auth";
import {
  getUserPhotoCountForLocationRecently,
  getUserSpotIdsRatedInLastHour,
} from "@/src/lib/api/contributions";
import { contributionLimitReason } from "@/src/lib/fullness";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return NextResponse.json({
      canContribute: false,
      canAddPhoto: false,
      reason: "unauthorized",
    });
  }

  const searchParams = request.nextUrl.searchParams;
  const locationId = searchParams.get("location_id");

  if (!locationId) {
    return NextResponse.json(
      { error: "Missing location_id parameter" },
      { status: 400 },
    );
  }

  if (session.user.role === "admin") {
    return NextResponse.json({
      canContribute: true,
      canAddPhoto: true,
      reason: null,
    });
  }

  const [recentPhotoCount, recentSpotIds] = await Promise.all([
    getUserPhotoCountForLocationRecently(session.user.id, Number(locationId)),
    getUserSpotIdsRatedInLastHour(session.user.id),
  ]);

  const limits = {
    recentPhotoCount,
    recentSpotIds,
    locationId: Number(locationId),
  };
  const ratingReason = contributionLimitReason({ ...limits, hasPhoto: false });
  const photoReason = contributionLimitReason({ ...limits, hasPhoto: true });

  return NextResponse.json({
    canContribute: ratingReason === null,
    canAddPhoto: photoReason === null,
    reason: ratingReason ?? photoReason,
  });
}
