import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { openSqlite } from '../../src/database/adapters/sqlite';
import { createSqliteScrapeStore } from '../../src/database/adapters/scrape-sqlite';
import { runSource } from '../../src/scrapers/engine/runner';
import { fixtureSource } from '../fixtures/source';
import { classifyJob } from '../../src/taxonomy/classifier';
import { normalizedJobSchema } from '../../src/core/validation/job';

const directories: string[] = [];
const connections: ReturnType<typeof openSqlite>[] = [];
afterEach(() => {
  for (const connection of connections.splice(0))
    if (connection.client.open) connection.close();
  for (const path of directories.splice(0))
    rmSync(path, { recursive: true, force: true });
});
function database() {
  const directory = mkdtempSync(join(tmpdir(), 'jobradar-'));
  directories.push(directory);
  const connection = openSqlite(join(directory, 'test.db'));
  connections.push(connection);
  migrate(connection.db, { migrationsFolder: './migrations/sqlite' });
  return { connection, store: createSqliteScrapeStore(connection) };
}
describe('scraper pipeline with local fixture source', () => {
  it('rolls back a job when its classification write fails', async () => {
    const { connection, store } = database();
    const sourceId = await store.ensureSource({
      slug: 'fixture',
      name: 'Fixture',
      baseUrl: 'https://jobs.example.test',
      enabled: true,
    });
    const job = normalizedJobSchema.parse({
      title: 'Frontend Developer',
      companyName: 'Example',
      sourceUrl: 'https://jobs.example.test/1',
    });
    const classification = classifyJob(job);
    const role = classification.classifications.find((c) => c.type === 'roles');
    expect(role).toBeDefined();
    classification.classifications.push({ ...role! });
    await expect(
      store.saveJob(
        sourceId,
        { externalId: '1', url: job.sourceUrl },
        job,
        'hash',
        new Date().toISOString(),
        false,
        classification,
      ),
    ).rejects.toThrow();
    expect(
      (
        connection.client.prepare('SELECT COUNT(*) AS n FROM jobs').get() as {
          n: number;
        }
      ).n,
    ).toBe(0);
    expect(
      (
        connection.client
          .prepare('SELECT COUNT(*) AS n FROM job_listings')
          .get() as { n: number }
      ).n,
    ).toBe(0);
    await store.close();
  });
  it('persists classifications and keeps unrelated listings active after a targeted run', async () => {
    const { connection, store } = database();
    const fixture = fixtureSource();
    const adapter = {
      ...fixture.adapter,
      policy: {
        ...fixture.adapter.policy,
        republication: 'summary-permitted' as const,
      },
      async extract(...args: Parameters<typeof fixture.adapter.extract>) {
        const raw = await fixture.adapter.extract(...args);
        return {
          ...raw,
          title:
            raw.reference.externalId === '1'
              ? 'Frontend Developer'
              : 'Backend Developer',
          requirements:
            raw.reference.externalId === '1'
              ? 'React and Next.js. At least 3 years of experience.'
              : '.NET and C#',
        };
      },
    };
    await runSource(adapter, {}, { store, httpOptions: fixture.httpOptions });
    const before = connection.client
      .prepare(
        'SELECT COUNT(*) AS n FROM job_classifications WHERE type=? AND taxonomy_id=?',
      )
      .get('roles', 'backend') as { n: number };
    expect(before.n).toBe(1);
    expect(
      (
        connection.client
          .prepare('SELECT COUNT(*) AS n FROM job_experience')
          .get() as { n: number }
      ).n,
    ).toBe(1);
    const filtered = fixtureSource({ omitSecond: true });
    const targeted = await runSource(
      { ...filtered.adapter, policy: adapter.policy, extract: adapter.extract },
      { filter: { roles: ['frontend'], skills: ['react'] } },
      { store, httpOptions: filtered.httpOptions },
    );
    expect(targeted.stats.expired).toBe(0);
    expect(
      (
        connection.client
          .prepare('SELECT COUNT(*) AS n FROM job_listings WHERE is_active=1')
          .get() as { n: number }
      ).n,
    ).toBe(2);
    const rows = await store.listJobsForReclassification();
    expect(rows).toHaveLength(2);
    for (const row of rows)
      await store.replaceClassifications(row.id, classifyJob(row.job));
    expect(
      (
        connection.client
          .prepare('SELECT COUNT(*) AS n FROM job_experience')
          .get() as { n: number }
      ).n,
    ).toBe(1);
    for (const row of rows)
      await store.replaceClassifications(row.id, classifyJob(row.job));
    expect(
      (
        connection.client
          .prepare(
            'SELECT COUNT(*) AS n FROM job_classifications WHERE type=? AND taxonomy_id=?',
          )
          .get('roles', 'backend') as { n: number }
      ).n,
    ).toBe(1);
    await store.close();
  });
  it('does not persist source body fields under link-only republication policy', async () => {
    const { connection, store } = database();
    const fixture = fixtureSource();
    const adapter = {
      ...fixture.adapter,
      async extract(...args: Parameters<typeof fixture.adapter.extract>) {
        return {
          ...(await fixture.adapter.extract(...args)),
          description: 'Fixture-only full description',
          requirements: 'React',
          technologies: 'React',
        };
      },
    };
    await runSource(adapter, {}, { store, httpOptions: fixture.httpOptions });
    const rows = connection.client
      .prepare('SELECT description, requirements, technologies FROM jobs')
      .all() as {
      description: string | null;
      requirements: string | null;
      technologies: string | null;
    }[];
    expect(rows).toHaveLength(2);
    expect(
      rows.every(
        (row) =>
          row.description === null &&
          row.requirements === null &&
          row.technologies === null,
      ),
    ).toBe(true);
    await store.close();
  });
  it('inserts, skips, updates, and prevents duplicates', async () => {
    const { connection, store } = database();
    const state = { duplicate: true, changed: false };
    const fixture = fixtureSource(state);
    const first = await runSource(
      fixture.adapter,
      {},
      { store, httpOptions: fixture.httpOptions },
    );
    expect(first.status).toBe('completed');
    expect(first.stats).toMatchObject({
      discovered: 3,
      unique: 2,
      duplicates: 1,
      inserted: 2,
      failed: 0,
    });
    const second = await runSource(
      fixture.adapter,
      {},
      { store, httpOptions: fixture.httpOptions },
    );
    expect(second.stats).toMatchObject({
      skipped: 2,
      unchanged: 2,
      inserted: 0,
    });
    state.changed = true;
    const changed = await runSource(
      fixture.adapter,
      {},
      { store, httpOptions: fixture.httpOptions },
    );
    expect(changed.stats).toMatchObject({
      updated: 1,
      unchanged: 1,
      inserted: 0,
      attempted: 1,
      skipped: 1,
    });
    expect(
      (
        connection.client
          .prepare('SELECT COUNT(*) AS count FROM job_listings')
          .get() as { count: number }
      ).count,
    ).toBe(2);
    await store.close();
  });
  it('never expires listings after partial, limited, failed, or dry runs', async () => {
    const { connection, store } = database();
    const full = fixtureSource();
    await runSource(full.adapter, {}, { store, httpOptions: full.httpOptions });
    const partial = fixtureSource({ omitSecond: true, partial: true });
    expect(
      (
        await runSource(
          partial.adapter,
          {},
          { store, httpOptions: partial.httpOptions },
        )
      ).discoveryComplete,
    ).toBe(false);
    const limited = fixtureSource({ omitSecond: true });
    expect(
      (
        await runSource(
          limited.adapter,
          { limit: 1 },
          { store, httpOptions: limited.httpOptions },
        )
      ).discoveryComplete,
    ).toBe(false);
    const failed = fixtureSource({ omitSecond: true, failDetail: true });
    const failure = await runSource(
      failed.adapter,
      { forceRefresh: true },
      { store, httpOptions: failed.httpOptions },
    );
    expect(failure.status).toBe('failed');
    const snapshot = () => ({
      runs: connection.client
        .prepare('SELECT COUNT(*) AS count FROM scrape_runs')
        .get(),
      errors: connection.client
        .prepare('SELECT COUNT(*) AS count FROM scrape_errors')
        .get(),
      companies: connection.client
        .prepare('SELECT * FROM companies ORDER BY id')
        .all(),
      jobs: connection.client.prepare('SELECT * FROM jobs ORDER BY id').all(),
      listings: connection.client
        .prepare('SELECT * FROM job_listings ORDER BY id')
        .all(),
      sources: connection.client
        .prepare('SELECT * FROM sources ORDER BY id')
        .all(),
      leases: connection.client
        .prepare('SELECT * FROM source_leases ORDER BY source_id')
        .all(),
    });
    const before = snapshot();
    const dry = await runSource(
      limited.adapter,
      { dryRun: true, forceRefresh: true },
      { store, httpOptions: limited.httpOptions },
    );
    expect(dry.dryRun).toBe(true);
    expect(snapshot()).toEqual(before);
    expect(
      connection.client
        .prepare(
          'SELECT is_active AS active, missing_count AS missing FROM job_listings WHERE external_id = ?',
        )
        .get('2') as { active: number; missing: number },
    ).toEqual({ active: 1, missing: 0 });
    await store.close();
  });
  it('expires after grace and reactivates a reappearing listing', async () => {
    const { connection, store } = database();
    const full = fixtureSource();
    await runSource(full.adapter, {}, { store, httpOptions: full.httpOptions });
    const missing = fixtureSource({ omitSecond: true });
    expect(
      (
        await runSource(
          missing.adapter,
          {},
          { store, httpOptions: missing.httpOptions },
        )
      ).stats.expired,
    ).toBe(0);
    expect(
      (
        await runSource(
          missing.adapter,
          {},
          { store, httpOptions: missing.httpOptions },
        )
      ).stats.expired,
    ).toBe(1);
    const inactive = connection.client
      .prepare(
        'SELECT is_active AS active FROM job_listings WHERE external_id = ?',
      )
      .get('2') as { active: number };
    expect(inactive.active).toBe(0);
    const reappeared = await runSource(
      full.adapter,
      {},
      { store, httpOptions: full.httpOptions },
    );
    expect(reappeared.stats.reactivated).toBe(1);
    expect(
      (
        connection.client
          .prepare(
            'SELECT is_active AS active FROM job_listings WHERE external_id = ?',
          )
          .get('2') as { active: number }
      ).active,
    ).toBe(1);
    await store.close();
  });
  it('honors explicitly trusted expiry dates and reactivates on a refreshed future record', async () => {
    const { connection, store } = database();
    const state = { expired: true };
    const fixture = fixtureSource(state);
    const first = await runSource(
      fixture.adapter,
      {},
      { store, httpOptions: fixture.httpOptions },
    );
    expect(first.stats).toMatchObject({ inserted: 2, expired: 1 });
    expect(
      (
        connection.client
          .prepare(
            'SELECT is_active AS active FROM job_listings WHERE external_id = ?',
          )
          .get('2') as { active: number }
      ).active,
    ).toBe(0);
    state.expired = false;
    const second = await runSource(
      fixture.adapter,
      { forceRefresh: true },
      { store, httpOptions: fixture.httpOptions },
    );
    expect(second.stats.reactivated).toBe(1);
    expect(
      (
        connection.client
          .prepare('SELECT is_active AS active FROM jobs WHERE title = ?')
          .get('Designer') as { active: number }
      ).active,
    ).toBe(1);
    await store.close();
  });
  it('records invalid data and never reconciles after invalid extraction or cancellation', async () => {
    const { connection, store } = database();
    const full = fixtureSource();
    await runSource(full.adapter, {}, { store, httpOptions: full.httpOptions });
    const invalid = fixtureSource({ invalid: true, omitSecond: true });
    const result = await runSource(
      invalid.adapter,
      { forceRefresh: true },
      { store, httpOptions: invalid.httpOptions },
    );
    expect(result.status).toBe('partial');
    expect(result.stats.invalid).toBe(1);
    const controller = new AbortController();
    controller.abort();
    const cancelled = await runSource(
      full.adapter,
      { signal: controller.signal },
      { store, httpOptions: full.httpOptions },
    );
    expect(cancelled.status).toBe('cancelled');
    expect(
      (
        connection.client
          .prepare(
            'SELECT missing_count AS count FROM job_listings WHERE external_id = ?',
          )
          .get('2') as { count: number }
      ).count,
    ).toBe(0);
    await store.close();
  });
  it('uses leases and rolls back related writes on failure', async () => {
    const { connection, store } = database();
    const sourceId = await store.ensureSource({
      slug: 'fixture',
      name: 'Fixture',
      baseUrl: 'https://jobs.example.test',
      enabled: true,
    });
    const now = new Date().toISOString();
    expect(await store.acquireLease(sourceId, 'one', now, 60_000)).toBe(true);
    expect(await store.acquireLease(sourceId, 'two', now, 60_000)).toBe(false);
    await store.releaseLease(sourceId, 'one');
    const badJob = {
      title: 'Test',
      companyName: 'Rollback Ltd',
      sourceUrl: 'https://jobs.example.test/1',
      description: null,
      responsibilities: null,
      requirements: null,
      qualifications: null,
      technologies: null,
      location: null,
      category: null,
      employmentType: null,
      experienceLevel: null,
      remoteStatus: null,
      salaryMin: null,
      salaryMax: null,
      currency: null,
      salaryPeriod: null,
      salaryOriginalText: null,
      publishedAt: null,
      expiresAt: null,
    };
    await expect(
      store.saveJob(
        'missing-source',
        { externalId: 'x', url: badJob.sourceUrl },
        badJob,
        'hash',
        now,
        false,
      ),
    ).rejects.toThrow();
    expect(
      (
        connection.client
          .prepare(
            'SELECT COUNT(*) AS count FROM companies WHERE normalized_name = ?',
          )
          .get('rollback ltd') as { count: number }
      ).count,
    ).toBe(0);
    await store.close();
  });
});
