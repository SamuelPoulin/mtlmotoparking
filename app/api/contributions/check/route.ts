import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/src/lib/auth";
import { getContributionLimits } from "@/src/lib/api/contributions";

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

  const { canRate, canAddPhoto } = await getContributionLimits(
    session.user.id,
    Number(locationId),
  );

  return NextResponse.json({
    canContribute: canRate,
    canAddPhoto,
    reason: canRate ? null : "spot_limit",
  });
}
