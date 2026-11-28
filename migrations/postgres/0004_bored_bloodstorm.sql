CREATE TABLE "job_experience" (
	"job_id" text NOT NULL,
	"ordinal" integer NOT NULL,
	"min_years" integer NOT NULL,
	"max_years" integer,
	"preferred" boolean NOT NULL,
	"mandatory" boolean NOT NULL,
	"evidence" text NOT NULL,
	"classifier_version" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "job_experience" ADD CONSTRAINT "job_experience_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "job_experience_unique" ON "job_experience" USING btree ("job_id","ordinal");--> statement-breakpoint
CREATE INDEX "job_experience_years_idx" ON "job_experience" USING btree ("min_years","max_years");