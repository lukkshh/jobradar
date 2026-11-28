import { describe, expect, it } from 'vitest';
import { migrate } from 'drizzle-orm/neon-http/migrator';
import { openPostgres } from '../../src/database/adapters/postgres';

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
  },
);
