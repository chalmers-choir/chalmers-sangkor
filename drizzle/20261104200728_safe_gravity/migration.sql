CREATE TABLE "publication_unit" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"working" jsonb NOT NULL,
	"current" jsonb,
	"previous" jsonb,
	"version" integer DEFAULT 1 NOT NULL,
	"refresh_revision" integer,
	"paths" jsonb NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone
);
