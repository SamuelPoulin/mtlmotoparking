import { NextResponse } from "next/server";

import { getLatestFreshFullnessBySpot } from "@/src/lib/api/contributions";

export async function GET() {
  const latest = await getLatestFreshFullnessBySpot();

  return NextResponse.json({ latest });
}
