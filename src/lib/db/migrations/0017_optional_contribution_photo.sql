ALTER TABLE "parking_spot_contributions" ALTER COLUMN "cloudinary_public_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "parking_spot_contributions" ALTER COLUMN "cloudinary_url" DROP NOT NULL;--> statement-breakpoint
UPDATE "parking_spot_contributions" SET "fullness" = GREATEST(1, CEIL("fullness" / 20.0));