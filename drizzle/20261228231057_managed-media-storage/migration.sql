-- Reset the editorial content and legacy image library. Owners re-import the initial content.
DELETE FROM publication_unit;
--> statement-breakpoint
DELETE FROM media_version;
--> statement-breakpoint
DELETE FROM media;
--> statement-breakpoint
CREATE TABLE "storage_file" (
	"id" uuid PRIMARY KEY,
	"digest" text NOT NULL,
	"delete_after" timestamp with time zone,
	"live_id" uuid GENERATED ALWAYS AS (case when delete_after is null then id end) STORED UNIQUE,
	"retry_after" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "media_version" DROP CONSTRAINT "media_version_pathname_unique";--> statement-breakpoint
ALTER TABLE "media_version" ADD COLUMN "file_id" uuid;--> statement-breakpoint
ALTER TABLE "media_version" DROP COLUMN "pathname";--> statement-breakpoint
ALTER TABLE "media_version" DROP COLUMN "cleanup_complete";--> statement-breakpoint
ALTER TABLE "media_version" ADD CONSTRAINT "media_version_file_id_key" UNIQUE("file_id");--> statement-breakpoint
CREATE INDEX "storage_file_due" ON "storage_file" ("delete_after") WHERE "delete_after" is not null;--> statement-breakpoint
ALTER TABLE "media_version" ADD CONSTRAINT "media_version_file_id_storage_file_live_id_fkey" FOREIGN KEY ("file_id") REFERENCES "storage_file"("live_id");--> statement-breakpoint
ALTER TABLE "media_version" ADD CONSTRAINT "media_version_ready_file" CHECK ("ready" = ("file_id" is not null));