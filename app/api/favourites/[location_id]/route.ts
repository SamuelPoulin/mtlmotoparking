import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/src/lib/auth";
import { deleteFavourite } from "@/src/lib/api/favourites";

type RouteContext = {
  params: Promise<{ location_id: string }>;
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { location_id } = await context.params;
    const locationId = Number(location_id);

    if (Number.isNaN(locationId)) {
      return NextResponse.json(
        { error: "Invalid location_id" },
        { status: 400 },
      );
    }

    await deleteFavourite(session.user.id, locationId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting favourite:", error);
    return NextResponse.json(
      { error: "Failed to delete favourite" },
      { status: 500 },
    );
  }
}
