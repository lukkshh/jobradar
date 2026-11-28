import {
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  index,
} from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
};
export const companies = sqliteTable(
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
export const sources = sqliteTable(
  'sources',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    baseUrl: text('base_url').notNull(),
    isEnabled: integer('is_enabled', { mode: 'boolean' })
      .notNull()
      .default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex('sources_slug_unique').on(t.slug)],
);
export const jobs = sqliteTable(
  'jobs',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    companyId: text('company_id').references(() => companies.id),
    description: text('description'),
    location: text('location'),
    category: text('category'),
    employmentType: text('employment_type'),
    experienceLevel: text('experience_level'),
    remoteStatus: text('remote_status'),
    salaryMin: integer('salary_min'),
    salaryMax: integer('salary_max'),
    currency: text('currency'),
    firstSeenAt: text('first_seen_at').notNull(),
    lastSeenAt: text('last_seen_at').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index('jobs_active_seen_idx').on(t.isActive, t.lastSeenAt),
    index('jobs_company_idx').on(t.companyId),
  ],
);
export const jobListings = sqliteTable(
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
    publishedAt: text('published_at'),
    expiresAt: text('expires_at'),
    contentHash: text('content_hash'),
    firstSeenAt: text('first_seen_at').notNull(),
    lastSeenAt: text('last_seen_at').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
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
export const scrapeRuns = sqliteTable(
  'scrape_runs',
  {
    id: text('id').primaryKey(),
    sourceId: text('source_id')
      .notNull()
      .references(() => sources.id),
    status: text('status').notNull(),
    startedAt: text('started_at').notNull(),
    finishedAt: text('finished_at'),
    discoveredCount: integer('discovered_count').notNull().default(0),
    insertedCount: integer('inserted_count').notNull().default(0),
    updatedCount: integer('updated_count').notNull().default(0),
    unchangedCount: integer('unchanged_count').notNull().default(0),
    failedCount: integer('failed_count').notNull().default(0),
    errorSummary: text('error_summary'),
  },
  (t) => [index('scrape_runs_source_started_idx').on(t.sourceId, t.startedAt)],
);
export const scrapeErrors = sqliteTable(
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
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('scrape_errors_run_idx').on(t.scrapeRunId)],
);
