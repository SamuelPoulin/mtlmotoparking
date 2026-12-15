import { z } from "zod";

import {
  isContributionAssetPublicId,
  isValidCloudinaryUrl,
} from "@/src/lib/validation/cloudinary";

export const DESCRIPTION_MAX_LENGTH = 280;

const locationIdSchema = z.coerce.number().int().positive();

export const contributionUploadSchema = z.object({
  location_id: locationIdSchema,
});

export const createContributionSchema = z
  .object({
    location_id: locationIdSchema,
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
    fullness: z.coerce.number().int().min(1).max(5),
    description: z.string().max(DESCRIPTION_MAX_LENGTH).optional().nullable(),
  })
  .refine((data) => !data.cloudinary_public_id === !data.cloudinary_url, {
    message: "cloudinary_public_id and cloudinary_url go together",
  });

export type CreateContributionInput = z.infer<typeof createContributionSchema>;
