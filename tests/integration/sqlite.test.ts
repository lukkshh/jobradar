import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { openSqlite } from '../../src/database/adapters/sqlite';

const directories: string[] = [];
afterEach(() => {
  for (const path of directories.splice(0))
    rmSync(path, { recursive: true, force: true });
});
describe('SQLite foundation', () => {
  it('migrates repeatedly and persists repository data', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'vakansia-'));
    directories.push(directory);
    const path = join(directory, 'jobs.db');
    const first = openSqlite(path);
    migrate(first.db, { migrationsFolder: './migrations/sqlite' });
    migrate(first.db, { migrationsFolder: './migrations/sqlite' });
    const source = await first.repositories.sources.create({
      slug: 'test',
      name: 'Test',
      baseUrl: 'https://example.com',
      isEnabled: true,
    });
    const company = await first.repositories.companies.create({
      name: 'Test Co',
      normalizedName: 'test co',
      website: null,
    });
    const job = await first.repositories.jobs.create({
      title: 'Engineer',
      companyId: company.id,
      description: null,
      location: null,
      category: null,
      salaryMin: null,
      salaryMax: null,
      currency: null,
    });
    const listing = await first.repositories.listings.create({
      jobId: job.id,
      sourceId: source.id,
      externalId: 'external-1',
      sourceUrl: 'https://example.com/jobs/1',
    });
    first.close();
    const second = openSqlite(path);
    expect(await second.repositories.sources.findBySlug('test')).toEqual(
      source,
    );
    expect(
      await second.repositories.listings.findBySourceExternal(
        source.id,
        'external-1',
      ),
    ).toEqual(listing);
    await expect(
      second.repositories.sources.create({
        slug: 'test',
        name: 'Again',
        baseUrl: 'https://example.com',
        isEnabled: true,
      }),
    ).rejects.toThrow();
    await expect(
      second.repositories.listings.create({
        jobId: 'missing',
        sourceId: source.id,
        externalId: 'broken',
        sourceUrl: 'https://example.com/broken',
      }),
    ).rejects.toThrow();
    second.close();
  });
});
