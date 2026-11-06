-- Drop the referencing owner and provider tables first. RESTRICT is the
-- default so unexpected dependencies stop this destructive cleanup safely.
DROP TABLE "website_administrator";--> statement-breakpoint
DROP TABLE "auth_account";--> statement-breakpoint
DROP TABLE "auth_session";--> statement-breakpoint
DROP TABLE "auth_verification";--> statement-breakpoint
DROP TABLE "auth_user";
