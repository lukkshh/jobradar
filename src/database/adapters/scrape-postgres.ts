import { randomUUID } from 'node:crypto';
import type {
  ScrapeStore,
  StoredListing,
  SaveOutcome,
  SaveResult,
} from '../repositories/scrape';
import type { NormalizedJob } from '../../core/validation/job';
import type { JobReference } from '../../scrapers/contracts';
import type { openPostgres } from './postgres';
import { jobFromRow } from '../repositories/classification-row';
import type { ClassificationResult } from '../../taxonomy/classifier';

type Connection = ReturnType<typeof openPostgres>;
export function createPostgresScrapeStore(connection: Connection): ScrapeStore {
  const sql = connection.client;
  const findSourceId = async (slug: string) => {
    const rows = await sql`SELECT id FROM sources WHERE slug = ${slug}`;
    return (rows[0]?.id as string | undefined) ?? null;
  };
  const findListing = async (
    sourceSlug: string,
    externalId: string,
  ): Promise<StoredListing | null> => {
    const rows =
      await sql`SELECT l.id, l.job_id, l.content_hash, l.change_token, l.last_extracted_at, l.expires_at,
      l.is_active, l.missing_count FROM job_listings l JOIN sources s ON s.id=l.source_id
      WHERE s.slug=${sourceSlug} AND l.external_id=${externalId}`;
    const row = rows[0];
    return row
      ? {
          id: String(row.id),
          jobId: String(row.job_id),
          contentHash: row.content_hash as string | null,
          changeToken: row.change_token as string | null,
          lastExtractedAt: row.last_extracted_at
            ? new Date(String(row.last_extracted_at)).toISOString()
            : null,
          expiresAt: row.expires_at
            ? new Date(String(row.expires_at)).toISOString()
            : null,
          isActive: Boolean(row.is_active),
          missingCount: Number(row.missing_count),
        }
      : null;
  };
  const findCompanyId = async (job: NormalizedJob): Promise<string | null> => {
    const normalized = job.companyName.toLocaleLowerCase('en-US');
    const rows =
      await sql`SELECT id FROM companies WHERE normalized_name=${normalized} ORDER BY created_at LIMIT 1`;
    return (rows[0]?.id as string | undefined) ?? null;
  };
  const classificationQueries = (
    jobId: string,
    result?: ClassificationResult,
  ) => {
    if (!result) return [];
    const queries = [
      sql`DELETE FROM job_classifications WHERE job_id=${jobId}`,
      sql`DELETE FROM job_experience WHERE job_id=${jobId}`,
    ];
    for (const c of result.classifications)
      queries.push(sql`INSERT INTO job_classifications (job_id, taxonomy_id, type, confidence, evidence_json, method, classifier_version)
        VALUES (${jobId}, ${c.taxonomyId}, ${c.type}, ${Math.round(c.confidence * 1000)}, ${JSON.stringify(c.evidence)}, ${c.method}, ${c.version})`);
    for (const [ordinal, experience] of result.experience.entries())
      queries.push(sql`INSERT INTO job_experience (job_id, ordinal, min_years, max_years, preferred, mandatory, evidence, classifier_version)
        VALUES (${jobId}, ${ordinal}, ${experience.minYears}, ${experience.maxYears}, ${experience.preferred}, ${experience.mandatory}, ${experience.evidence}, ${result.version})`);
    return queries;
  };
  return {
    async replaceClassifications(jobId, result) {
      await sql.transaction(classificationQueries(jobId, result));
    },
    async listJobsForReclassification(afterId = '', limit = 100) {
      const rows =
        await sql`SELECT j.*, c.name AS company_name, l.source_url, l.published_at, l.expires_at
        FROM jobs j JOIN companies c ON c.id=j.company_id
        JOIN job_listings l ON l.job_id=j.id
        WHERE j.id > ${afterId} AND l.id=(SELECT MIN(id) FROM job_listings WHERE job_id=j.id)
        ORDER BY j.id LIMIT ${limit}`;
      return rows.map((row) => ({ id: String(row.id), job: jobFromRow(row) }));
    },
    findSourceId,
    async ensureSource(source) {
      const id = randomUUID();
      const at = new Date();
      const rows =
        await sql`INSERT INTO sources (id, slug, name, base_url, is_enabled, created_at, updated_at)
        VALUES (${id}, ${source.slug}, ${source.name}, ${source.baseUrl}, ${source.enabled}, ${at}, ${at})
        ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, base_url=EXCLUDED.base_url,
        is_enabled=EXCLUDED.is_enabled, updated_at=EXCLUDED.updated_at RETURNING id`;
      return String(rows[0].id);
    },
    async acquireLease(sourceId, runId, now, ttlMs) {
      const expires = new Date(Date.parse(now) + ttlMs);
      const current = new Date(now);
      const rows =
        await sql`INSERT INTO source_leases (source_id, run_id, expires_at)
        VALUES (${sourceId}, ${runId}, ${expires}) ON CONFLICT (source_id) DO UPDATE SET
        run_id=EXCLUDED.run_id, expires_at=EXCLUDED.expires_at
        WHERE source_leases.expires_at <= ${current} RETURNING source_id`;
      return rows.length === 1;
    },
    async renewLease(sourceId, runId, expiresAt) {
      const rows =
        await sql`UPDATE source_leases SET expires_at=${new Date(expiresAt)}
        WHERE source_id=${sourceId} AND run_id=${runId} RETURNING source_id`;
      return rows.length === 1;
    },
    async releaseLease(sourceId, runId) {
      await sql`DELETE FROM source_leases WHERE source_id=${sourceId} AND run_id=${runId}`;
    },
    async startRun(sourceId, runId, startedAt) {
      await sql`INSERT INTO scrape_runs (id, source_id, status, started_at)
        VALUES (${runId}, ${sourceId}, 'running', ${new Date(startedAt)})`;
    },
    async finishRun(_sourceId, result, finishedAt) {
      const s = result.stats;
      await sql`UPDATE scrape_runs SET status=${result.status}, finished_at=${new Date(finishedAt)},
        discovered_count=${s.discovered}, inserted_count=${s.inserted}, updated_count=${s.updated},
        unchanged_count=${s.unchanged}, failed_count=${s.failed},
        error_summary=${result.errors[0]?.message ?? null}, discovery_complete=${result.discoveryComplete},
        stats_json=${JSON.stringify(s)} WHERE id=${result.runId}`;
    },
    async recordError(sourceId, runId, error, at) {
      await sql`INSERT INTO scrape_errors (id, scrape_run_id, source_id, source_url, error_code, error_message, created_at)
        VALUES (${randomUUID()}, ${runId}, ${sourceId}, ${error.sourceUrl ?? null}, ${error.code}, ${error.message}, ${new Date(at)})`;
    },
    findListing,
    async touchListing(sourceId, externalId, at) {
      const rows =
        await sql`SELECT job_id, is_active FROM job_listings WHERE source_id=${sourceId} AND external_id=${externalId}`;
      if (!rows[0]) throw new Error('Listing disappeared.');
      const jobId = String(rows[0].job_id);
      const active = Boolean(rows[0].is_active);
      const time = new Date(at);
      await sql.transaction([
        sql`UPDATE job_listings SET last_seen_at=${time}, is_active=true, missing_count=0, updated_at=${time}
          WHERE source_id=${sourceId} AND external_id=${externalId}`,
        sql`UPDATE jobs SET last_seen_at=${time}, is_active=true, updated_at=${time} WHERE id=${jobId}`,
      ]);
      return active ? 'unchanged' : 'reactivated';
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
      const rows =
        await sql`SELECT id, job_id, content_hash, is_active FROM job_listings
        WHERE source_id=${sourceId} AND external_id=${reference.externalId}`;
      const existing = rows[0];
      const time = new Date(at);
      if (existing && existing.content_hash === hash) {
        const wasActive = Boolean(existing.is_active);
        await sql.transaction([
          sql`UPDATE job_listings SET source_url=${job.sourceUrl}, published_at=${job.publishedAt ? new Date(job.publishedAt) : null},
            expires_at=${job.expiresAt ? new Date(job.expiresAt) : null}, change_token=${reference.changeToken ?? null},
            last_seen_at=${time}, last_extracted_at=${time}, missing_count=0, is_active=${!explicitExpired}, updated_at=${time}
            WHERE id=${String(existing.id)}`,
          sql`UPDATE jobs SET is_active=EXISTS(SELECT 1 FROM job_listings WHERE job_id=${String(existing.job_id)} AND is_active=true),
            last_seen_at=${time}, updated_at=${time} WHERE id=${String(existing.job_id)}`,
          ...classificationQueries(String(existing.job_id), classification),
        ]);
        return {
          action: !wasActive && !explicitExpired ? 'reactivated' : 'unchanged',
          expired: explicitExpired && wasActive,
        };
      }
      let employerId = await findCompanyId(job);
      const createCompany = !employerId;
      employerId ??= randomUUID();
      const normalized = job.companyName.toLocaleLowerCase('en-US');
      const companyQuery = sql`INSERT INTO companies (id, name, normalized_name, website, created_at, updated_at)
        VALUES (${employerId}, ${job.companyName}, ${normalized}, NULL, ${time}, ${time})`;
      const jobId = existing ? String(existing.job_id) : randomUUID();
      const jobQuery = existing
        ? sql`UPDATE jobs SET title=${job.title}, company_id=${employerId}, description=${job.description}, responsibilities=${job.responsibilities}, requirements=${job.requirements}, qualifications=${job.qualifications}, technologies=${job.technologies}, location=${job.location},
          category=${job.category}, employment_type=${job.employmentType}, experience_level=${job.experienceLevel},
          remote_status=${job.remoteStatus}, salary_min=${job.salaryMin}, salary_max=${job.salaryMax}, currency=${job.currency},
          salary_period=${job.salaryPeriod}, salary_original_text=${job.salaryOriginalText},
          last_seen_at=${time}, is_active=true, updated_at=${time} WHERE id=${jobId}`
        : sql`INSERT INTO jobs (id, title, company_id, description, responsibilities, requirements, qualifications, technologies, location, category, employment_type, experience_level, remote_status,
          salary_min, salary_max, currency, salary_period, salary_original_text, first_seen_at, last_seen_at, is_active, created_at, updated_at)
          VALUES (${jobId}, ${job.title}, ${employerId}, ${job.description}, ${job.responsibilities}, ${job.requirements}, ${job.qualifications}, ${job.technologies}, ${job.location}, ${job.category},
          ${job.employmentType}, ${job.experienceLevel}, ${job.remoteStatus}, ${job.salaryMin}, ${job.salaryMax}, ${job.currency},
          ${job.salaryPeriod}, ${job.salaryOriginalText},
          ${time}, ${time}, ${!explicitExpired}, ${time}, ${time})`;
      const listingQuery = existing
        ? sql`UPDATE job_listings SET source_url=${job.sourceUrl}, published_at=${job.publishedAt ? new Date(job.publishedAt) : null},
          expires_at=${job.expiresAt ? new Date(job.expiresAt) : null}, content_hash=${hash},
          change_token=${reference.changeToken ?? null}, last_seen_at=${time}, last_extracted_at=${time},
          is_active=${!explicitExpired}, missing_count=0, updated_at=${time} WHERE id=${String(existing.id)}`
        : sql`INSERT INTO job_listings (id, job_id, source_id, external_id, source_url, published_at, expires_at,
          content_hash, change_token, first_seen_at, last_seen_at, last_extracted_at, is_active, missing_count, created_at, updated_at)
          VALUES (${randomUUID()}, ${jobId}, ${sourceId}, ${reference.externalId}, ${job.sourceUrl},
          ${job.publishedAt ? new Date(job.publishedAt) : null}, ${job.expiresAt ? new Date(job.expiresAt) : null},
          ${hash}, ${reference.changeToken ?? null}, ${time}, ${time}, ${time}, ${!explicitExpired}, 0, ${time}, ${time})`;
      const activityQuery = sql`UPDATE jobs SET is_active=EXISTS(SELECT 1 FROM job_listings WHERE job_id=${jobId} AND is_active=true),
        updated_at=${time} WHERE id=${jobId}`;
      const queries = [
        jobQuery,
        listingQuery,
        activityQuery,
        ...classificationQueries(jobId, classification),
      ];
      if (createCompany) queries.unshift(companyQuery);
      await sql.transaction(queries);
      const action: SaveOutcome = existing
        ? !Boolean(existing.is_active) && !explicitExpired
          ? 'reactivated'
          : 'updated'
        : 'inserted';
      return {
        action,
        expired: explicitExpired && (!existing || Boolean(existing.is_active)),
      };
    },
    async reconcileMissing(sourceId, seenExternalIds, graceRuns, at) {
      const rows =
        await sql`SELECT id, job_id, external_id, missing_count FROM job_listings
        WHERE source_id=${sourceId} AND is_active=true`;
      let expired = 0;
      const time = new Date(at);
      for (const row of rows) {
        if (seenExternalIds.has(String(row.external_id))) continue;
        const count = Number(row.missing_count) + 1;
        const inactive = count >= graceRuns;
        await sql.transaction([
          sql`UPDATE job_listings SET missing_count=${count}, is_active=${!inactive}, updated_at=${time} WHERE id=${String(row.id)}`,
          sql`UPDATE jobs SET is_active=EXISTS(SELECT 1 FROM job_listings WHERE job_id=${String(row.job_id)} AND is_active=true),
            updated_at=${time} WHERE id=${String(row.job_id)}`,
        ]);
        if (inactive) expired++;
      }
      return expired;
    },
    close: connection.close,
  };
}
