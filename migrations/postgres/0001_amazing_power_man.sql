CREATE TABLE "source_leases" (
	"source_id" text PRIMARY KEY NOT NULL,
	"run_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "job_listings" ADD COLUMN "change_token" text;--> statement-breakpoint
ALTER TABLE "job_listings" ADD COLUMN "last_extracted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "job_listings" ADD COLUMN "missing_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "scrape_runs" ADD COLUMN "discovery_complete" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "scrape_runs" ADD COLUMN "stats_json" text;--> statement-breakpoint
ALTER TABLE "source_leases" ADD CONSTRAINT "source_leases_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE no action ON UPDATE no action;