import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/src/lib/auth";
import { generateSignature } from "@/src/lib/api/cloudinary";
import { getContributionRejection } from "@/src/lib/api/contributions";
import { contributionUploadSchema } from "@/src/lib/validation/contributions";

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = contributionUploadSchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Missing or invalid location_id" },
      { status: 400 },
    );
  }

  const rejection = await getContributionRejection(
    session.user,
    parsed.data.location_id,
    { withPhoto: true },
  );
  if (rejection) {
    return NextResponse.json(
      { error: rejection.error },
      { status: rejection.status },
    );
  }

  const signatureData = generateSignature(
    "community-parking-spot-picture",
    session.user.id,
  );

  return NextResponse.json(signatureData);
}
