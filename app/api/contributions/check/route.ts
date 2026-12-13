import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/src/lib/auth";
import { getUserContributionCountForLocationRecently } from "@/src/lib/api/contributions";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return NextResponse.json({ canContribute: false, reason: "unauthorized" });
  }

  const searchParams = request.nextUrl.searchParams;
  const locationId = searchParams.get("location_id");
  const isAdmin = session?.user?.role === "admin";

  if (!locationId) {
    return NextResponse.json(
      { error: "Missing location_id parameter" },
      { status: 400 },
    );
  }

  const count = await getUserContributionCountForLocationRecently(
    session.user.id,
    Number(locationId),
  );

  let reason = null;

  if (!isAdmin && count >= 1) {
    reason = "limit_reached";
  }

  return NextResponse.json({
    canContribute: isAdmin ? true : count < 1,
    reason,
  });
}
