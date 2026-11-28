import { parseDatabaseConfig } from '../core/config/env';

async function main() {
  const action = process.argv[2];
  if (!['setup', 'migrate', 'check'].includes(action))
    throw new Error('Use setup, migrate, or check.');
  const config = parseDatabaseConfig();
  if (config.provider === 'sqlite') {
    const { openSqlite } = await import('../database/adapters/sqlite');
    const { migrate } = await import('drizzle-orm/better-sqlite3/migrator');
    const database = openSqlite(config.path);
    try {
      if (action !== 'check')
        migrate(database.db, { migrationsFolder: './migrations/sqlite' });
      database.client.prepare('SELECT 1').get();
      console.log(`SQLite ${action} complete.`);
    } finally {
      database.close();
    }
  } else {
    const { openPostgres } = await import('../database/adapters/postgres');
    const { migrate } = await import('drizzle-orm/neon-http/migrator');
    const database = openPostgres(config.url);
    if (action !== 'check')
      await migrate(database.db, { migrationsFolder: './migrations/postgres' });
    await database.client`SELECT 1`;
    console.log(`PostgreSQL ${action} complete.`);
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Database command failed.',
  );
  process.exitCode = 1;
});
