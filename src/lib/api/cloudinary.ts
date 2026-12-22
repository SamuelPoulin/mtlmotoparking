import { v2 as cloudinary } from "cloudinary";

import { getContributionsWithPhotoByUser } from "@/src/lib/api/contributions";
import type { ParkingSpotContribution } from "@/src/lib/db/schema";
import {
  CONTRIBUTION_UPLOAD_ROOT,
  isContributionAssetPublicId,
} from "@/src/lib/validation/cloudinary";

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  // Otherwise rejected requests carry the API secret into our error logs.
  hide_sensitive: true,
});

const LEGACY_UPLOAD_WINDOW_MS = 10 * 60 * 1000;

function userFolder(userId: string) {
  return `${CONTRIBUTION_UPLOAD_ROOT}/${userId}/`;
}

export async function deleteUserPhotos(userId: string): Promise<void> {
  let next_cursor: string | undefined;
  do {
    ({ next_cursor } = await cloudinary.api.delete_resources_by_prefix(
      userFolder(userId),
      { invalidate: true, next_cursor },
    ));
  } while (next_cursor);

  const contributions = await getContributionsWithPhotoByUser(userId);
  await Promise.all(
    contributions
      .filter((c) => !c.cloudinary_public_id?.startsWith(userFolder(userId)))
      .map(deleteContributionPhoto),
  );
}

export async function deleteContributionPhoto({
  user_id,
  cloudinary_public_id: publicId,
  createdAt,
}: ParkingSpotContribution): Promise<void> {
  if (!publicId) {
    return;
  }

  if (
    !publicId.startsWith(userFolder(user_id)) &&
    !(await isLegacyUpload(publicId, createdAt))
  ) {
    console.warn(`Not deleting unverified Cloudinary asset ${publicId}`);
    return;
  }

  await cloudinary.uploader.destroy(publicId, { invalidate: true });
}

// Before March 2026, photos had no user folder or owner and the client could
// save any ID, so only trust an asset uploaded right before its contribution.
async function isLegacyUpload(
  publicId: string,
  contributedAt: Date,
): Promise<boolean> {
  try {
    const resource = await cloudinary.api.resource(publicId, { context: true });
    const age = contributedAt.getTime() - Date.parse(resource.created_at);

    return (
      !resource.context?.custom?.owner_user_id &&
      Math.abs(age) < LEGACY_UPLOAD_WINDOW_MS
    );
  } catch (error) {
    if ((error as { error?: { http_code?: number } }).error?.http_code === 404) {
      return false;
    }
    throw error;
  }
}

export async function verifyContributionAssetOwnership({
  publicId,
  expectedOwnerUserId,
  expectedSecureUrl,
}: {
  publicId: string;
  expectedOwnerUserId: string;
  expectedSecureUrl?: string;
}): Promise<boolean> {
  if (!isContributionAssetPublicId(publicId)) {
    return false;
  }

  try {
    const resource = await cloudinary.api.resource(publicId, {
      context: true,
    });

    const ownerUserId = resource.context?.custom?.owner_user_id;

    if (resource.resource_type !== "image") {
      return false;
    }

    if (ownerUserId !== expectedOwnerUserId) {
      return false;
    }

    if (expectedSecureUrl && resource.secure_url !== expectedSecureUrl) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export function generateSignature(uploadPreset: string, userId: string) {
  const signedParams = {
    timestamp: Math.round(Date.now() / 1000),
    upload_preset: uploadPreset,
    folder: `${CONTRIBUTION_UPLOAD_ROOT}/${userId}`,
    context: `owner_user_id=${userId}`,
    allowed_formats: "jpg,png,webp,heic,heif,avif",
    // Incoming transformation: originals are downscaled before being stored.
    transformation: "c_limit,w_2048,h_2048",
  };

  const signature = cloudinary.utils.api_sign_request(
    signedParams,
    process.env.CLOUDINARY_API_SECRET as string,
  );

  return {
    cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME as string,
    params: {
      ...signedParams,
      signature,
      api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY as string,
    },
  };
}
