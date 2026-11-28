import { parseDatabaseConfig } from '@/core/config/env';

export async function openDatabase() {
  const config = parseDatabaseConfig();
  if (config.provider === 'postgres') {
    const { openPostgres } = await import('./adapters/postgres');
    return openPostgres(config.url);
  }
  const { openSqlite } = await import('./adapters/sqlite');
  return openSqlite(config.path);
}
