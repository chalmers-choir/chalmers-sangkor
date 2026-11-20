CREATE TABLE "admin_actor" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_issuer" text NOT NULL,
	"provider_subject" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_session" (
	"token_digest" text PRIMARY KEY NOT NULL,
	"actor_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_sign_in_code" (
	"code_digest" text PRIMARY KEY NOT NULL,
	"actor_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "website_administrator" ADD COLUMN "actor_id" uuid;--> statement-breakpoint
ALTER TABLE "admin_session" ADD CONSTRAINT "admin_session_actor_id_admin_actor_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_actor"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_sign_in_code" ADD CONSTRAINT "admin_sign_in_code_actor_id_admin_actor_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_actor"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "admin_actor_provider_identity_idx" ON "admin_actor" USING btree ("provider_issuer","provider_subject");--> statement-breakpoint
CREATE INDEX "admin_session_actor_idx" ON "admin_session" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "admin_sign_in_code_actor_idx" ON "admin_sign_in_code" USING btree ("actor_id");--> statement-breakpoint
ALTER TABLE "website_administrator" ADD CONSTRAINT "website_administrator_actor_id_admin_actor_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."admin_actor"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "website_administrator" ADD CONSTRAINT "website_administrator_actor_id_unique" UNIQUE("actor_id");--> statement-breakpoint
-- Keep an existing owner: it becomes a CLI identity that signs in with a code.
INSERT INTO "admin_actor" ("provider_issuer", "provider_subject", "display_name")
SELECT 'chalmers-sangkor:cli', lower("auth_user"."email"), "auth_user"."name"
FROM "website_administrator" INNER JOIN "auth_user" ON "auth_user"."id" = "website_administrator"."user_id";--> statement-breakpoint
UPDATE "website_administrator" SET "actor_id" = "admin_actor"."id"
FROM "auth_user", "admin_actor"
WHERE "auth_user"."id" = "website_administrator"."user_id"
	AND "admin_actor"."provider_issuer" = 'chalmers-sangkor:cli'
	AND "admin_actor"."provider_subject" = lower("auth_user"."email");--> statement-breakpoint
ALTER TABLE "website_administrator" DROP CONSTRAINT "website_administrator_user_id_unique";--> statement-breakpoint
ALTER TABLE "website_administrator" DROP CONSTRAINT "website_administrator_user_id_auth_user_id_fk";--> statement-breakpoint
ALTER TABLE "website_administrator" ALTER COLUMN "actor_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "website_administrator" DROP COLUMN "user_id";--> statement-breakpoint
DROP TABLE "auth_account";--> statement-breakpoint
DROP TABLE "auth_session";--> statement-breakpoint
DROP TABLE "auth_verification";--> statement-breakpoint
DROP TABLE "auth_user";
