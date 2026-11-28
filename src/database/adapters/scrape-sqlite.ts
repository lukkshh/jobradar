import { randomUUID } from 'node:crypto';
import type { NormalizedJob } from '../../core/validation/job';
import type {
  StoredListing,
  ScrapeStore,
  SaveOutcome,
  SaveResult,
} from '../repositories/scrape';
import type { JobReference } from '../../scrapers/contracts';
import type { openSqlite } from './sqlite';
import { jobFromRow } from '../repositories/classification-row';
import type { ClassificationResult } from '../../taxonomy/classifier';

type Connection = ReturnType<typeof openSqlite>;
export function createSqliteScrapeStore(connection: Connection): ScrapeStore {
  const sql = connection.client;
  const findSourceId = async (slug: string): Promise<string | null> =>
    (
      sql.prepare('SELECT id FROM sources WHERE slug = ?').get(slug) as
        { id: string } | undefined
    )?.id ?? null;
  const findListing = async (
    slug: string,
    externalId: string,
  ): Promise<StoredListing | null> => {
    const row = sql
      .prepare(
        `SELECT l.id, l.job_id AS jobId, l.content_hash AS contentHash,
      l.change_token AS changeToken, l.last_extracted_at AS lastExtractedAt,
      l.expires_at AS expiresAt,
      l.is_active AS isActive, l.missing_count AS missingCount FROM job_listings l
      JOIN sources s ON s.id = l.source_id WHERE s.slug = ? AND l.external_id = ?`,
      )
      .get(slug, externalId) as
      (Omit<StoredListing, 'isActive'> & { isActive: number }) | undefined;
    return row ? { ...row, isActive: Boolean(row.isActive) } : null;
  };
  const companyId = (job: NormalizedJob, at: string): string => {
    const normalized = job.companyName.toLocaleLowerCase('en-US');
    const row = sql
      .prepare(
        'SELECT id FROM companies WHERE normalized_name = ? ORDER BY created_at LIMIT 1',
      )
      .get(normalized) as { id: string } | undefined;
    if (row) return row.id;
    const id = randomUUID();
    sql
      .prepare(
        'INSERT INTO companies (id, name, normalized_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(id, job.companyName, normalized, at, at);
    return id;
  };
  const jobValues = (job: NormalizedJob, employerId: string) => [
    job.title,
    employerId,
    job.description,
    job.responsibilities,
    job.requirements,
    job.qualifications,
    job.technologies,
    job.location,
    job.category,
    job.employmentType,
    job.experienceLevel,
    job.remoteStatus,
    job.salaryMin,
    job.salaryMax,
    job.currency,
    job.salaryPeriod,
    job.salaryOriginalText,
  ];
  const writeClassifications = (
    jobId: string,
    result: ClassificationResult,
  ) => {
    sql.prepare('DELETE FROM job_classifications WHERE job_id=?').run(jobId);
    sql.prepare('DELETE FROM job_experience WHERE job_id=?').run(jobId);
    const insert = sql.prepare(`INSERT INTO job_classifications
      (job_id, taxonomy_id, type, confidence, evidence_json, method, classifier_version)
      VALUES (?, ?, ?, ?, ?, ?, ?)`);
    for (const c of result.classifications)
      insert.run(
        jobId,
        c.taxonomyId,
        c.type,
        Math.round(c.confidence * 1000),
        JSON.stringify(c.evidence),
        c.method,
        c.version,
      );
    const insertExperience = sql.prepare(`INSERT INTO job_experience
      (job_id, ordinal, min_years, max_years, preferred, mandatory, evidence, classifier_version)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const [ordinal, experience] of result.experience.entries())
      insertExperience.run(
        jobId,
        ordinal,
        experience.minYears,
        experience.maxYears,
        Number(experience.preferred),
        Number(experience.mandatory),
        experience.evidence,
        result.version,
      );
  };
  return {
    async replaceClassifications(jobId, result) {
      sql.transaction(() => writeClassifications(jobId, result))();
    },
    async listJobsForReclassification(afterId = '', limit = 100) {
      const rows = sql
        .prepare(
          `SELECT j.*, c.name AS company_name, l.source_url, l.published_at, l.expires_at
        FROM jobs j JOIN companies c ON c.id=j.company_id
        JOIN job_listings l ON l.job_id=j.id
        WHERE j.id > ? AND l.id=(SELECT MIN(id) FROM job_listings WHERE job_id=j.id)
        ORDER BY j.id LIMIT ?`,
        )
        .all(afterId, limit) as Record<string, unknown>[];
      return rows.map((row) => ({ id: String(row.id), job: jobFromRow(row) }));
    },
    findSourceId,
    async ensureSource(source) {
      const at = new Date().toISOString();
      const id = randomUUID();
      sql
        .prepare(
          `INSERT INTO sources (id, slug, name, base_url, is_enabled, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET
        name=excluded.name, base_url=excluded.base_url, is_enabled=excluded.is_enabled, updated_at=excluded.updated_at`,
        )
        .run(
          id,
          source.slug,
          source.name,
          source.baseUrl,
          Number(source.enabled),
          at,
          at,
        );
      return (await findSourceId(source.slug))!;
    },
    async acquireLease(sourceId, runId, now, ttlMs) {
      const expiresAt = new Date(Date.parse(now) + ttlMs).toISOString();
      const result = sql
        .prepare(
          `INSERT INTO source_leases (source_id, run_id, expires_at) VALUES (?, ?, ?)
        ON CONFLICT(source_id) DO UPDATE SET run_id=excluded.run_id, expires_at=excluded.expires_at
        WHERE source_leases.expires_at <= ?`,
        )
        .run(sourceId, runId, expiresAt, now);
      return result.changes === 1;
    },
    async renewLease(sourceId, runId, expiresAt) {
      return (
        sql
          .prepare(
            'UPDATE source_leases SET expires_at = ? WHERE source_id = ? AND run_id = ?',
          )
          .run(expiresAt, sourceId, runId).changes === 1
      );
    },
    async releaseLease(sourceId, runId) {
      sql
        .prepare('DELETE FROM source_leases WHERE source_id = ? AND run_id = ?')
        .run(sourceId, runId);
    },
    async startRun(sourceId, runId, startedAt) {
      sql
        .prepare(
          'INSERT INTO scrape_runs (id, source_id, status, started_at) VALUES (?, ?, ?, ?)',
        )
        .run(runId, sourceId, 'running', startedAt);
    },
    async finishRun(_sourceId, result, finishedAt) {
      sql
        .prepare(
          `UPDATE scrape_runs SET status=?, finished_at=?, discovered_count=?, inserted_count=?,
        updated_count=?, unchanged_count=?, failed_count=?, error_summary=?, discovery_complete=?, stats_json=? WHERE id=?`,
        )
        .run(
          result.status,
          finishedAt,
          result.stats.discovered,
          result.stats.inserted,
          result.stats.updated,
          result.stats.unchanged,
          result.stats.failed,
          result.errors[0]?.message ?? null,
          Number(result.discoveryComplete),
          JSON.stringify(result.stats),
          result.runId,
        );
    },
    async recordError(sourceId, runId, error, at) {
      sql
        .prepare(
          `INSERT INTO scrape_errors (id, scrape_run_id, source_id, source_url, error_code, error_message, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          randomUUID(),
          runId,
          sourceId,
          error.sourceUrl ?? null,
          error.code,
          error.message,
          at,
        );
    },
    findListing,
    async touchListing(sourceId, externalId, at) {
      return sql.transaction(() => {
        const row = sql
          .prepare(
            'SELECT id, job_id AS jobId, is_active AS isActive FROM job_listings WHERE source_id=? AND external_id=?',
          )
          .get(sourceId, externalId) as
          { id: string; jobId: string; isActive: number } | undefined;
        if (!row) throw new Error('Listing disappeared.');
        sql
          .prepare(
            'UPDATE job_listings SET last_seen_at=?, is_active=1, missing_count=0, updated_at=? WHERE id=?',
          )
          .run(at, at, row.id);
        sql
          .prepare(
            'UPDATE jobs SET last_seen_at=?, is_active=1, updated_at=? WHERE id=?',
          )
          .run(at, at, row.jobId);
        return row.isActive ? 'unchanged' : 'reactivated';
      })();
    },
    async saveJob(
      sourceId,
      reference: JobReference,
      job: NormalizedJob,
      hash: string,
      at: string,
      explicitExpired: boolean,
      classification?: ClassificationResult,
    ): Promise<SaveResult> {
      return sql.transaction((): SaveResult => {
        const existing = sql
          .prepare(
            'SELECT id, job_id AS jobId, content_hash AS contentHash, is_active AS isActive FROM job_listings WHERE source_id=? AND external_id=?',
          )
          .get(sourceId, reference.externalId) as
          | {
              id: string;
              jobId: string;
              contentHash: string | null;
              isActive: number;
            }
          | undefined;
        if (existing) {
          if (existing.contentHash !== hash) {
            const employerId = companyId(job, at);
            sql
              .prepare(
                `UPDATE jobs SET title=?, company_id=?, description=?, responsibilities=?, requirements=?, qualifications=?, technologies=?, location=?, category=?, employment_type=?,
              experience_level=?, remote_status=?, salary_min=?, salary_max=?, currency=?, salary_period=?,
              salary_original_text=?, last_seen_at=?, is_active=1, updated_at=? WHERE id=?`,
              )
              .run(...jobValues(job, employerId), at, at, existing.jobId);
          } else
            sql
              .prepare(
                'UPDATE jobs SET last_seen_at=?, is_active=1, updated_at=? WHERE id=?',
              )
              .run(at, at, existing.jobId);
          sql
            .prepare(
              `UPDATE job_listings SET source_url=?, published_at=?, expires_at=?, content_hash=?, change_token=?,
            last_seen_at=?, last_extracted_at=?, is_active=?, missing_count=0, updated_at=? WHERE id=?`,
            )
            .run(
              job.sourceUrl,
              job.publishedAt,
              job.expiresAt,
              hash,
              reference.changeToken ?? null,
              at,
              at,
              Number(!explicitExpired),
              at,
              existing.id,
            );
          sql
            .prepare(
              `UPDATE jobs SET is_active=EXISTS(SELECT 1 FROM job_listings WHERE job_id=? AND is_active=1),
            updated_at=? WHERE id=?`,
            )
            .run(existing.jobId, at, existing.jobId);
          if (classification)
            writeClassifications(existing.jobId, classification);
          const action: SaveOutcome =
            !existing.isActive && !explicitExpired
              ? 'reactivated'
              : existing.contentHash === hash
                ? 'unchanged'
                : 'updated';
          return {
            action,
            expired: explicitExpired && Boolean(existing.isActive),
          };
        }
        const employerId = companyId(job, at);
        const jobId = randomUUID();
        sql
          .prepare(
            `INSERT INTO jobs (id, title, company_id, description, responsibilities, requirements, qualifications, technologies, location, category, employment_type,
          experience_level, remote_status, salary_min, salary_max, currency, salary_period, salary_original_text,
          first_seen_at, last_seen_at, is_active, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            jobId,
            ...jobValues(job, employerId),
            at,
            at,
            Number(!explicitExpired),
            at,
            at,
          );
        sql
          .prepare(
            `INSERT INTO job_listings (id, job_id, source_id, external_id, source_url, published_at, expires_at,
          content_hash, change_token, first_seen_at, last_seen_at, last_extracted_at, is_active, missing_count, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          )
          .run(
            randomUUID(),
            jobId,
            sourceId,
            reference.externalId,
            job.sourceUrl,
            job.publishedAt,
            job.expiresAt,
            hash,
            reference.changeToken ?? null,
            at,
            at,
            at,
            Number(!explicitExpired),
            at,
            at,
          );
        if (classification) writeClassifications(jobId, classification);
        return { action: 'inserted', expired: explicitExpired };
      })();
    },
    async reconcileMissing(sourceId, seenExternalIds, graceRuns, at) {
      return sql.transaction(() => {
        let expired = 0;
        const rows = sql
          .prepare(
            'SELECT id, job_id AS jobId, external_id AS externalId, missing_count AS missingCount FROM job_listings WHERE source_id=? AND is_active=1',
          )
          .all(sourceId) as {
          id: string;
          jobId: string;
          externalId: string;
          missingCount: number;
        }[];
        for (const row of rows) {
          if (seenExternalIds.has(row.externalId)) continue;
          const count = row.missingCount + 1;
          const inactive = count >= graceRuns;
          sql
            .prepare(
              'UPDATE job_listings SET missing_count=?, is_active=?, updated_at=? WHERE id=?',
            )
            .run(count, Number(!inactive), at, row.id);
          if (inactive) {
            expired++;
            sql
              .prepare(
                `UPDATE jobs SET is_active=0, updated_at=? WHERE id=? AND NOT EXISTS
              (SELECT 1 FROM job_listings WHERE job_id=? AND is_active=1)`,
              )
              .run(at, row.jobId, row.jobId);
          }
        }
        return expired;
      })();
    },
    close: () => {
      connection.close();
    },
  };
}
