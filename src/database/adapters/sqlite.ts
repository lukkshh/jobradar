import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { eq, and } from 'drizzle-orm';
import * as schema from '../schema/sqlite';
import type { Repositories } from '../repositories';

export function openSqlite(path: string, options: { readonly?: boolean } = {}) {
  const filename = path === ':memory:' ? path : resolve(path);
  if (filename !== ':memory:' && !options.readonly)
    mkdirSync(dirname(filename), { recursive: true });
  const client = new Database(filename, {
    timeout: 5000,
    readonly: Boolean(options.readonly),
    fileMustExist: Boolean(options.readonly),
  });
  client.pragma('foreign_keys = ON');
  if (filename !== ':memory:' && !options.readonly)
    client.pragma('journal_mode = WAL');
  const db = drizzle(client, { schema });
  const now = () => new Date().toISOString();
  const repositories: Repositories = {
    sources: {
      async create(input) {
        const record = { id: randomUUID(), ...input };
        db.insert(schema.sources)
          .values({ ...record, createdAt: now(), updatedAt: now() })
          .run();
        return record;
      },
      async findBySlug(slug) {
        const row = db
          .select()
          .from(schema.sources)
          .where(eq(schema.sources.slug, slug))
          .get();
        return row
          ? {
              id: row.id,
              slug: row.slug,
              name: row.name,
              baseUrl: row.baseUrl,
              isEnabled: row.isEnabled,
            }
          : null;
      },
    },
    companies: {
      async create(input) {
        const record = { id: randomUUID(), ...input };
        db.insert(schema.companies)
          .values({ ...record, createdAt: now(), updatedAt: now() })
          .run();
        return record;
      },
    },
    jobs: {
      async create(input) {
        const record = { id: randomUUID(), ...input };
        const time = now();
        db.insert(schema.jobs)
          .values({
            ...record,
            firstSeenAt: time,
            lastSeenAt: time,
            createdAt: time,
            updatedAt: time,
          })
          .run();
        return record;
      },
    },
    listings: {
      async create(input) {
        const record = { id: randomUUID(), ...input };
        const time = now();
        db.insert(schema.jobListings)
          .values({
            ...record,
            firstSeenAt: time,
            lastSeenAt: time,
            createdAt: time,
            updatedAt: time,
          })
          .run();
        return record;
      },
      async findBySourceExternal(sourceId, externalId) {
        const row = db
          .select()
          .from(schema.jobListings)
          .where(
            and(
              eq(schema.jobListings.sourceId, sourceId),
              eq(schema.jobListings.externalId, externalId),
            ),
          )
          .get();
        return row
          ? {
              id: row.id,
              jobId: row.jobId,
              sourceId: row.sourceId,
              externalId: row.externalId,
              sourceUrl: row.sourceUrl,
            }
          : null;
      },
    },
  };
  return { client, db, repositories, close: () => client.close() };
}
