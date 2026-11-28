import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
};
export const companies = pgTable(
  'companies',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    website: text('website'),
    ...timestamps,
  },
  (t) => [index('companies_normalized_name_idx').on(t.normalizedName)],
);
export const sources = pgTable(
  'sources',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    baseUrl: text('base_url').notNull(),
    isEnabled: boolean('is_enabled').notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex('sources_slug_unique').on(t.slug)],
);
export const jobs = pgTable(
  'jobs',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    companyId: text('company_id').references(() => companies.id),
    description: text('description'),
    responsibilities: text('responsibilities'),
    requirements: text('requirements'),
    qualifications: text('qualifications'),
    technologies: text('technologies'),
    location: text('location'),
    category: text('category'),
    employmentType: text('employment_type'),
    experienceLevel: text('experience_level'),
    remoteStatus: text('remote_status'),
    salaryMin: integer('salary_min'),
    salaryMax: integer('salary_max'),
    currency: text('currency'),
    salaryPeriod: text('salary_period'),
    salaryOriginalText: text('salary_original_text'),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index('jobs_active_seen_idx').on(t.isActive, t.lastSeenAt),
    index('jobs_company_idx').on(t.companyId),
  ],
);
export const jobListings = pgTable(
  'job_listings',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => jobs.id),
    sourceId: text('source_id')
      .notNull()
      .references(() => sources.id),
    externalId: text('external_id').notNull(),
    sourceUrl: text('source_url').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    contentHash: text('content_hash'),
    changeToken: text('change_token'),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
    lastExtractedAt: timestamp('last_extracted_at', { withTimezone: true }),
    missingCount: integer('missing_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('job_listings_source_external_unique').on(
      t.sourceId,
      t.externalId,
    ),
    index('job_listings_job_idx').on(t.jobId),
  ],
);
export const scrapeRuns = pgTable(
  'scrape_runs',
  {
    id: text('id').primaryKey(),
    sourceId: text('source_id')
      .notNull()
      .references(() => sources.id),
    status: text('status').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    discoveredCount: integer('discovered_count').notNull().default(0),
    insertedCount: integer('inserted_count').notNull().default(0),
    updatedCount: integer('updated_count').notNull().default(0),
    unchangedCount: integer('unchanged_count').notNull().default(0),
    failedCount: integer('failed_count').notNull().default(0),
    errorSummary: text('error_summary'),
    discoveryComplete: boolean('discovery_complete').notNull().default(false),
    statsJson: text('stats_json'),
  },
  (t) => [index('scrape_runs_source_started_idx').on(t.sourceId, t.startedAt)],
);
export const scrapeErrors = pgTable(
  'scrape_errors',
  {
    id: text('id').primaryKey(),
    scrapeRunId: text('scrape_run_id')
      .notNull()
      .references(() => scrapeRuns.id),
    sourceId: text('source_id')
      .notNull()
      .references(() => sources.id),
    sourceUrl: text('source_url'),
    errorCode: text('error_code').notNull(),
    errorMessage: text('error_message').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('scrape_errors_run_idx').on(t.scrapeRunId)],
);
export const sourceLeases = pgTable('source_leases', {
  sourceId: text('source_id')
    .primaryKey()
    .references(() => sources.id),
  runId: text('run_id').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});
export const jobClassifications = pgTable(
  'job_classifications',
  {
    jobId: text('job_id')
      .notNull()
      .references(() => jobs.id),
    taxonomyId: text('taxonomy_id').notNull(),
    type: text('type').notNull(),
    confidence: integer('confidence').notNull(),
    evidenceJson: text('evidence_json').notNull(),
    method: text('method').notNull(),
    classifierVersion: text('classifier_version').notNull(),
  },
  (t) => [
    uniqueIndex('job_classifications_unique').on(t.jobId, t.type, t.taxonomyId),
    index('job_classifications_lookup_idx').on(t.type, t.taxonomyId, t.jobId),
  ],
);
export const jobExperience = pgTable(
  'job_experience',
  {
    jobId: text('job_id')
      .notNull()
      .references(() => jobs.id),
    ordinal: integer('ordinal').notNull(),
    minYears: integer('min_years').notNull(),
    maxYears: integer('max_years'),
    preferred: boolean('preferred').notNull(),
    mandatory: boolean('mandatory').notNull(),
    evidence: text('evidence').notNull(),
    classifierVersion: text('classifier_version').notNull(),
  },
  (t) => [
    uniqueIndex('job_experience_unique').on(t.jobId, t.ordinal),
    index('job_experience_years_idx').on(t.minYears, t.maxYears),
  ],
);
