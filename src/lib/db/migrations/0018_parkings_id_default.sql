-- 0002 never applied this, so only databases built from scratch lack the default.
CREATE SEQUENCE IF NOT EXISTS "parkings_id_seq" AS integer OWNED BY "parkings"."id";--> statement-breakpoint
ALTER TABLE "parkings" ALTER COLUMN "id" SET DEFAULT nextval('parkings_id_seq');
