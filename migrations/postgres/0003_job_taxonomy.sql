ALTER TABLE "jobs" ADD COLUMN "responsibilities" text;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "requirements" text;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "qualifications" text;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "technologies" text;--> statement-breakpoint
CREATE TABLE "job_classifications" (
  "job_id" text NOT NULL,
  "taxonomy_id" text NOT NULL,
  "type" text NOT NULL,
  "confidence" integer NOT NULL,
  "evidence_json" text NOT NULL,
  "method" text NOT NULL,
  "classifier_version" text NOT NULL
);--> statement-breakpoint
ALTER TABLE "job_classifications" ADD CONSTRAINT "job_classifications_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "job_classifications_unique" ON "job_classifications" USING btree ("job_id","type","taxonomy_id");--> statement-breakpoint
CREATE INDEX "job_classifications_lookup_idx" ON "job_classifications" USING btree ("type","taxonomy_id","job_id");
