import { NextRequest, NextResponse } from "next/server";
import { count, desc, eq } from "drizzle-orm";

import { auth } from "@/src/lib/auth";
import { toViewerContribution } from "@/src/lib/api/contributions";
import { zoneId } from "@/src/lib/api/parkings";
import { db } from "@/src/lib/db/drizzle";
import {
  locations,
  parking_spot_contributions,
  user,
} from "@/src/lib/db/schema";

export type ParkingSpotContributionWithLocation = {
  id: number;
  cloudinary_public_id: string | null;
  cloudinary_url: string | null;
  fullness: number;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
  user_id?: string;
  isOwner: boolean;
  user: {
    id: string;
    email: string;
    name: string | null;
    image: string | null;
  } | null;
  location_id: number;
  location: {
    id: number;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
  } | null;
};

export type UserSettingsResponse = {
  navigationApp: string | null;
  contributions: ParkingSpotContributionWithLocation[];
  total: number;
};

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = 5;
    const offset = parseInt(request.nextUrl.searchParams.get("offset") || "0");

    const [userData] = await db
      .select({ navigationApp: user.navigationApp })
      .from(user)
      .where(eq(user.id, session.user.id))
      .limit(1);

    const [{ total }] = await db
      .select({ total: count() })
      .from(parking_spot_contributions)
      .where(eq(parking_spot_contributions.user_id, session.user.id));

    const contributions = await db
      .select({
        id: parking_spot_contributions.id,
        cloudinary_public_id: parking_spot_contributions.cloudinary_public_id,
        cloudinary_url: parking_spot_contributions.cloudinary_url,
        fullness: parking_spot_contributions.fullness,
        description: parking_spot_contributions.description,
        createdAt: parking_spot_contributions.createdAt,
        updatedAt: parking_spot_contributions.updatedAt,
        user_id: parking_spot_contributions.user_id,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        },
        location_id: zoneId,
        location: {
          id: locations.id,
          address: locations.address,
          latitude: locations.latitude,
          longitude: locations.longitude,
        },
      })
      .from(parking_spot_contributions)
      .leftJoin(
        locations,
        eq(parking_spot_contributions.location_id, locations.id),
      )
      .leftJoin(user, eq(parking_spot_contributions.user_id, user.id))
      .where(eq(parking_spot_contributions.user_id, session.user.id))
      .orderBy(desc(parking_spot_contributions.createdAt))
      .limit(limit)
      .offset(offset);

    const response: UserSettingsResponse = {
      navigationApp: userData?.navigationApp ?? null,
      contributions: contributions.map((c) =>
        toViewerContribution(c, session.user),
      ),
      total,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fetching user settings:", error);
    return NextResponse.json(
      { error: "Failed to fetch user settings" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { navigationApp } = body;

    if (
      navigationApp !== null &&
      navigationApp !== "waze" &&
      navigationApp !== "google" &&
      navigationApp !== "apple"
    ) {
      return NextResponse.json(
        { error: "Invalid navigation app" },
        { status: 400 },
      );
    }

    await db
      .update(user)
      .set({ navigationApp })
      .where(eq(user.id, session.user.id));

    return NextResponse.json({ success: true, navigationApp });
  } catch (error) {
    console.error("Error updating user settings:", error);
    return NextResponse.json(
      { error: "Failed to update user settings" },
      { status: 500 },
    );
  }
}
