import { describe, expect, it } from 'vitest';
import { parseDatabaseConfig } from '../../src/core/config/env';
import { normalizedJobSchema } from '../../src/core/validation/job';

describe('database configuration', () => {
  it('defaults to SQLite', () =>
    expect(parseDatabaseConfig({})).toEqual({
      provider: 'sqlite',
      path: './data/vakansia.db',
    }));
  it('selects PostgreSQL from URL', () =>
    expect(
      parseDatabaseConfig({ DATABASE_URL: 'postgresql://u:p@localhost/db' })
        .provider,
    ).toBe('postgres'));
  it('honors explicit provider', () =>
    expect(
      parseDatabaseConfig({
        DB_PROVIDER: 'sqlite',
        DATABASE_URL: 'postgresql://u:p@localhost/db',
      }).provider,
    ).toBe('sqlite'));
  it('rejects invalid provider and missing URL', () => {
    expect(() => parseDatabaseConfig({ DB_PROVIDER: 'bad' })).toThrow();
    expect(() => parseDatabaseConfig({ DB_PROVIDER: 'postgres' })).toThrow();
  });
  it('requires PostgreSQL on Vercel', () =>
    expect(() => parseDatabaseConfig({ VERCEL: '1' })).toThrow());
});
describe('normalized vacancy validation', () => {
  it('preserves unknown fields as null', () => {
    const job = normalizedJobSchema.parse({
      title: 'Engineer',
      companyName: 'Acme',
      sourceUrl: 'https://example.com/job',
    });
    expect(job.salaryMin).toBeNull();
  });
  it('rejects inverted salary ranges', () =>
    expect(() =>
      normalizedJobSchema.parse({
        title: 'Engineer',
        companyName: 'Acme',
        sourceUrl: 'https://example.com/job',
        salaryMin: 200,
        salaryMax: 100,
      }),
    ).toThrow());
});
