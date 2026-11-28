import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

loadEnv({ quiet: true });

const schema = z.object({
  DB_PROVIDER: z.enum(['sqlite', 'postgres']).optional(),
  DATABASE_URL: z.string().optional(),
  SQLITE_PATH: z.string().min(1).default('./data/vakansia.db'),
  TEST_DATABASE_URL: z.string().optional(),
  VERCEL: z.string().optional(),
});

export type DatabaseConfig =
  { provider: 'sqlite'; path: string } | { provider: 'postgres'; url: string };

export function parseDatabaseConfig(
  input: Record<string, unknown> = process.env,
): DatabaseConfig {
  const env = schema.parse(input);
  const provider =
    env.DB_PROVIDER ?? (env.DATABASE_URL ? 'postgres' : 'sqlite');
  if (env.VERCEL && provider !== 'postgres')
    throw new Error(
      'Vercel deployments require DB_PROVIDER=postgres and DATABASE_URL.',
    );
  if (provider === 'postgres') {
    if (!env.DATABASE_URL)
      throw new Error('DATABASE_URL is required for PostgreSQL.');
    const url = new URL(env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname)
      throw new Error('DATABASE_URL must be a PostgreSQL connection string.');
    return { provider, url: env.DATABASE_URL };
  }
  return { provider, path: env.SQLITE_PATH };
}
