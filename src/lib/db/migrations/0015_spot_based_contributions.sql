-- Remove non-motorcycle signs ingested while the city API silently ignored our CODE_RPA filter.
DELETE FROM "parkings" WHERE "rpa_code" IS NULL OR "rpa_code" NOT IN ('R-MO', 'R-MT', 'R-TN', 'OUT-SDX-12');--> statement-breakpoint

-- Contributions and favourites now belong to the physical spot (location) instead of a specific sign.
ALTER TABLE "parking_spot_contributions" ADD COLUMN "location_id" integer;--> statement-breakpoint
ALTER TABLE "parking_favourites" ADD COLUMN "location_id" integer;--> statement-breakpoint
UPDATE "parking_spot_contributions" AS c SET "location_id" = p."location_id" FROM "parkings" AS p WHERE p."id" = c."parking_id";--> statement-breakpoint
UPDATE "parking_favourites" AS f SET "location_id" = p."location_id" FROM "parkings" AS p WHERE p."id" = f."parking_id";--> statement-breakpoint
DELETE FROM "parking_spot_contributions" WHERE "location_id" IS NULL;--> statement-breakpoint
DELETE FROM "parking_favourites" WHERE "location_id" IS NULL;--> statement-breakpoint
DELETE FROM "parking_favourites" AS a USING "parking_favourites" AS b WHERE a."user_id" = b."user_id" AND a."location_id" = b."location_id" AND a."id" > b."id";--> statement-breakpoint

ALTER TABLE "parking_favourites" DROP CONSTRAINT "favourites_user_parking_unique";--> statement-breakpoint
DROP INDEX "contributions_parking_id_idx";--> statement-breakpoint
ALTER TABLE "parking_spot_contributions" DROP COLUMN "parking_id";--> statement-breakpoint
ALTER TABLE "parking_favourites" DROP COLUMN "parking_id";--> statement-breakpoint

ALTER TABLE "parking_spot_contributions" ALTER COLUMN "location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "parking_favourites" ALTER COLUMN "location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "parking_spot_contributions" ADD CONSTRAINT "parking_spot_contributions_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parking_favourites" ADD CONSTRAINT "parking_favourites_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contributions_location_id_idx" ON "parking_spot_contributions" USING btree ("location_id");--> statement-breakpoint
ALTER TABLE "parking_favourites" ADD CONSTRAINT "favourites_user_location_unique" UNIQUE("user_id","location_id");--> statement-breakpoint

-- Drop locations left without any sign, contribution or favourite.
DELETE FROM "locations" AS l
WHERE NOT EXISTS (SELECT 1 FROM "parkings" AS p WHERE p."location_id" = l."id")
  AND NOT EXISTS (SELECT 1 FROM "parking_spot_contributions" AS c WHERE c."location_id" = l."id")
  AND NOT EXISTS (SELECT 1 FROM "parking_favourites" AS f WHERE f."location_id" = l."id");
