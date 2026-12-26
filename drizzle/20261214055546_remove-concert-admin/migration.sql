ALTER TABLE "concerts" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "performances" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "concerts" CASCADE;--> statement-breakpoint
DROP TABLE "performances" CASCADE;--> statement-breakpoint
DROP INDEX "publication_concert_slug_idx";--> statement-breakpoint
DROP TYPE "public"."publication_status";