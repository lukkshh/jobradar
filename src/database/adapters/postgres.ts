import { randomUUID } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { eq, and } from 'drizzle-orm';
import * as schema from '../schema/postgres';
import type { Repositories } from '../repositories';

export function openPostgres(url: string) {
  const client = neon(url);
  const db = drizzle({ client, schema });
  const now = () => new Date();
  const repositories: Repositories = {
    sources: {
      async create(input) {
        const record = { id: randomUUID(), ...input };
        await db
          .insert(schema.sources)
          .values({ ...record, createdAt: now(), updatedAt: now() });
        return record;
      },
      async findBySlug(slug) {
        const [row] = await db
          .select()
          .from(schema.sources)
          .where(eq(schema.sources.slug, slug))
          .limit(1);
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
        await db
          .insert(schema.companies)
          .values({ ...record, createdAt: now(), updatedAt: now() });
        return record;
      },
    },
    jobs: {
      async create(input) {
        const record = { id: randomUUID(), ...input };
        const time = now();
        await db.insert(schema.jobs).values({
          ...record,
          firstSeenAt: time,
          lastSeenAt: time,
          createdAt: time,
          updatedAt: time,
        });
        return record;
      },
    },
    listings: {
      async create(input) {
        const record = { id: randomUUID(), ...input };
        const time = now();
        await db.insert(schema.jobListings).values({
          ...record,
          firstSeenAt: time,
          lastSeenAt: time,
          createdAt: time,
          updatedAt: time,
        });
        return record;
      },
      async findBySourceExternal(sourceId, externalId) {
        const [row] = await db
          .select()
          .from(schema.jobListings)
          .where(
            and(
              eq(schema.jobListings.sourceId, sourceId),
              eq(schema.jobListings.externalId, externalId),
            ),
          )
          .limit(1);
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
  return { client, db, repositories, close: () => {} };
}
