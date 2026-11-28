import { defineConfig } from 'drizzle-kit';
import { parseDatabaseConfig } from './src/core/config/env';

const database = parseDatabaseConfig();
export default defineConfig(
  database.provider === 'postgres'
    ? {
        dialect: 'postgresql',
        schema: './src/database/schema/postgres.ts',
        out: './migrations/postgres',
        dbCredentials: { url: database.url },
      }
    : {
        dialect: 'sqlite',
        schema: './src/database/schema/sqlite.ts',
        out: './migrations/sqlite',
        dbCredentials: { url: database.path },
      },
);
