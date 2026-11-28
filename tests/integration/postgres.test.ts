import { describe, expect, it } from 'vitest';
import { migrate } from 'drizzle-orm/neon-http/migrator';
import { openPostgres } from '../../src/database/adapters/postgres';
import { createPostgresScrapeStore } from '../../src/database/adapters/scrape-postgres';
import { fixtureSource } from '../fixtures/source';
import { runSource } from '../../src/scrapers/engine/runner';

const testUrl = process.env.TEST_DATABASE_URL;
describe.skipIf(!testUrl || testUrl === process.env.DATABASE_URL)(
  'PostgreSQL foundation (dedicated test database)',
  () => {
    it('migrates and performs the shared source operation', async () => {
      const database = openPostgres(testUrl!);
      await migrate(database.db, { migrationsFolder: './migrations/postgres' });
      const slug = `test-${crypto.randomUUID()}`;
      const source = await database.repositories.sources.create({
        slug,
        name: 'Test',
        baseUrl: 'https://example.com',
        isEnabled: true,
      });
      expect(await database.repositories.sources.findBySlug(slug)).toEqual(
        source,
      );
    });
    it('persists fixture listings idempotently through Neon HTTP transactions', async () => {
      const database = openPostgres(testUrl!);
      await migrate(database.db, { migrationsFolder: './migrations/postgres' });
      const store = createPostgresScrapeStore(database);
      const fixture = fixtureSource();
      const adapter = {
        ...fixture.adapter,
        slug: `fixture-${crypto.randomUUID()}`,
      };
      const first = await runSource(
        adapter,
        {},
        { store, httpOptions: fixture.httpOptions },
      );
      const second = await runSource(
        adapter,
        {},
        { store, httpOptions: fixture.httpOptions },
      );
      expect(first.stats.inserted).toBe(2);
      expect(second.stats.inserted).toBe(0);
      expect(second.stats.unchanged).toBe(2);
    });
  },
);
