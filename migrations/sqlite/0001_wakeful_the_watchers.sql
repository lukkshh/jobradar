CREATE TABLE `source_leases` (
	`source_id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `job_listings` ADD `change_token` text;--> statement-breakpoint
ALTER TABLE `job_listings` ADD `last_extracted_at` text;--> statement-breakpoint
ALTER TABLE `job_listings` ADD `missing_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `scrape_runs` ADD `discovery_complete` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `scrape_runs` ADD `stats_json` text;