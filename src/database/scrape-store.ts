import { parseDatabaseConfig } from '../core/config/env';
import type { ScrapeStore } from './repositories/scrape';
import { existsSync } from 'node:fs';

export async function openScrapeStore(
  options: { readonly?: boolean } = {},
): Promise<ScrapeStore | undefined> {
  const config = parseDatabaseConfig();
  if (config.provider === 'postgres') {
    const { openPostgres } = await import('./adapters/postgres');
    const { createPostgresScrapeStore } =
      await import('./adapters/scrape-postgres');
    return createPostgresScrapeStore(openPostgres(config.url));
  }
  if (options.readonly && !existsSync(config.path)) return undefined;
  const { openSqlite } = await import('./adapters/sqlite');
  const { createSqliteScrapeStore } = await import('./adapters/scrape-sqlite');
  return createSqliteScrapeStore(
    openSqlite(config.path, { readonly: options.readonly }),
  );
}
