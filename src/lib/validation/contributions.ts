import { z } from "zod";

import { FULLNESS_MAX, FULLNESS_MIN } from "@/src/lib/fullness";
import {
  isContributionAssetPublicId,
  isValidCloudinaryUrl,
} from "@/src/lib/validation/cloudinary";

export const DESCRIPTION_MAX_LENGTH = 280;

export const createContributionSchema = z
  .object({
    location_id: z.coerce.number().int().positive(),
    cloudinary_public_id: z
      .string()
      .min(1)
      .refine(isContributionAssetPublicId, "Invalid cloudinary_public_id")
      .nullish(),
    cloudinary_url: z
      .string()
      .url()
      .refine(isValidCloudinaryUrl, "Invalid cloudinary_url")
      .nullish(),
    fullness: z.coerce.number().int().min(FULLNESS_MIN).max(FULLNESS_MAX),
    description: z.string().max(DESCRIPTION_MAX_LENGTH).optional().nullable(),
  })
  .refine((data) => !data.cloudinary_public_id === !data.cloudinary_url, {
    message: "cloudinary_public_id and cloudinary_url go together",
  });

export type CreateContributionInput = z.infer<typeof createContributionSchema>;
