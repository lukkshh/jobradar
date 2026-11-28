CREATE TABLE `job_experience` (
	`job_id` text NOT NULL,
	`ordinal` integer NOT NULL,
	`min_years` integer NOT NULL,
	`max_years` integer,
	`preferred` integer NOT NULL,
	`mandatory` integer NOT NULL,
	`evidence` text NOT NULL,
	`classifier_version` text NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `job_experience_unique` ON `job_experience` (`job_id`,`ordinal`);--> statement-breakpoint
CREATE INDEX `job_experience_years_idx` ON `job_experience` (`min_years`,`max_years`);