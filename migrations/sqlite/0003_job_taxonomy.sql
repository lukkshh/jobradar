ALTER TABLE `jobs` ADD `responsibilities` text;--> statement-breakpoint
ALTER TABLE `jobs` ADD `requirements` text;--> statement-breakpoint
ALTER TABLE `jobs` ADD `qualifications` text;--> statement-breakpoint
ALTER TABLE `jobs` ADD `technologies` text;--> statement-breakpoint
CREATE TABLE `job_classifications` (
  `job_id` text NOT NULL,
  `taxonomy_id` text NOT NULL,
  `type` text NOT NULL,
  `confidence` integer NOT NULL,
  `evidence_json` text NOT NULL,
  `method` text NOT NULL,
  `classifier_version` text NOT NULL,
  FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE no action
);--> statement-breakpoint
CREATE UNIQUE INDEX `job_classifications_unique` ON `job_classifications` (`job_id`,`type`,`taxonomy_id`);--> statement-breakpoint
CREATE INDEX `job_classifications_lookup_idx` ON `job_classifications` (`type`,`taxonomy_id`,`job_id`);
