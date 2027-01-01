CREATE TYPE "public"."signup_phone" AS ENUM('iphone', 'android');--> statement-breakpoint
CREATE TABLE "signups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"environment_id" uuid NOT NULL,
	"email" text NOT NULL,
	"phone" "signup_phone",
	"other_games" boolean DEFAULT false NOT NULL,
	"confirm_token_hash" text,
	"confirm_expires_at" timestamp with time zone,
	"emailed_at" timestamp with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone,
	"invited_at" timestamp with time zone,
	CONSTRAINT "signups_confirm_token_hash_unique" UNIQUE("confirm_token_hash"),
	CONSTRAINT "signups_environment_id_email_unique" UNIQUE("environment_id","email")
);
--> statement-breakpoint
ALTER TABLE "signups" ADD CONSTRAINT "signups_environment_id_environments_id_fk" FOREIGN KEY ("environment_id") REFERENCES "public"."environments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "signups_env_created_idx" ON "signups" USING btree ("environment_id","created_at","id");