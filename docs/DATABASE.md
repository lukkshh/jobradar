# Database

Provider selection: explicit `DB_PROVIDER`; otherwise `DATABASE_URL` implies PostgreSQL; otherwise SQLite. `VERCEL` requires PostgreSQL. Invalid configuration fails; PostgreSQL errors never trigger fallback. The standalone CLI loads `.env` through the shared config module.

SQLite: `better-sqlite3`, persistent `SQLITE_PATH`, parent directory creation, foreign keys, WAL for files, 5-second busy timeout, and explicit close after CLI commands. PostgreSQL: Neon serverless HTTP driver, lazy connection, no native SQLite import on the PostgreSQL branch. Use a pooled URL for application queries and a direct URL for schema migrations where Neon requires it. Never put credentials in `NEXT_PUBLIC_` variables.

Dialect schemas are in `src/database/schema`; generated Drizzle migrations are in `migrations/{sqlite,postgres}`. Run `pnpm db:migrate` after schema changes. Six tables cover companies, sources, jobs, source listings, scrape runs, and errors. Listing identity is unique by `(source_id, external_id)`; a job can have multiple listings. Timestamps are UTC; salary values are minor currency units. No deduplication algorithm is implemented.

Future GitHub Actions scraping should run independently of Vercel, use a dedicated Neon secret, manual and scheduled triggers, concurrency limits, timeouts, and per-source rate limits. The tentative two-hour schedule must be checked against permissions and cost. Before public deployment verify Vercel and Neon free-tier and commercial terms.
