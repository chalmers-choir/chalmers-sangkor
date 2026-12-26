CREATE TABLE "admin_login_replay" (
	"digest" text PRIMARY KEY,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_logout_replay" (
	"issuer" text,
	"jti" text,
	"subject" text,
	"sid" text,
	"issued_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "admin_logout_replay_pkey" PRIMARY KEY("issuer","jti")
);
--> statement-breakpoint
ALTER TABLE "admin_session" ADD COLUMN "hub_session_id" text;--> statement-breakpoint
ALTER TABLE "admin_session" ADD COLUMN "hub_login_started_at" timestamp with time zone;