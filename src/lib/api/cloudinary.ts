import { v2 as cloudinary } from "cloudinary";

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

export async function deleteUserPhotos(userId: string): Promise<void> {
  let next_cursor: string | undefined;
  do {
    ({ next_cursor } = await cloudinary.api.delete_resources_by_prefix(
      `${CONTRIBUTION_UPLOAD_ROOT}/${userId}/`,
      { invalidate: true, next_cursor },
    ));
  } while (next_cursor);
}

export async function deleteContributionPhoto(publicId: string): Promise<void> {
  await cloudinary.uploader.destroy(publicId, { invalidate: true });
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
