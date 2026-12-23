CREATE TABLE "bookie_feed_snapshot" (
	"origin" text PRIMARY KEY NOT NULL,
	"concerts" jsonb NOT NULL,
	"synced_at" timestamp with time zone NOT NULL
);
