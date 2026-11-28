# Vakansia

Foundation for a modular Georgian vacancy aggregator. **Phase 1 only:** no live scraping, vacancy search, export, final design, or scheduled collection exists yet.

## Local start

Use Node.js 26.13.1 and pnpm 12.23.0. On Windows PowerShell with script execution disabled, use `pnpm.cmd`.

```sh
pnpm install
pnpm setup
pnpm dev
```

Open `http://localhost:3000`; `GET /api/health` returns only `{ "status": "ok" }`. The default database is `./data/vakansia.db`; no cloud account or `.env` is required. SQLite data persists across restarts. Use `pnpm db:check` to check connectivity.

## Configuration

Copy `.env.example` to `.env` only when changing defaults. `DB_PROVIDER=sqlite|postgres` takes precedence. Without it, `DATABASE_URL` selects PostgreSQL; otherwise SQLite. `SQLITE_PATH` changes the local file. PostgreSQL needs a server-side Neon `DATABASE_URL` and must not silently fall back. `TEST_DATABASE_URL` is reserved for a dedicated isolated test database. Do not point tests at production. Vercel deployments require PostgreSQL.

## Commands

`pnpm dev`, `build`, `start`, `setup`, `lint`, `format`, `format:check`, `typecheck`, `test`, `db:migrate`, `db:check`, and `db:studio`. Migrations are provider-specific under `migrations/`; run `pnpm db:migrate` after pulling schema changes. For PostgreSQL migrations use a direct Neon connection string where required; application reads may use a pooled string.

## Design and next steps

See [PROJECT.md](docs/PROJECT.md), [ARCHITECTURE.md](docs/ARCHITECTURE.md), [DATABASE.md](docs/DATABASE.md), [ROADMAP.md](docs/ROADMAP.md), and [SKILLS.md](docs/SKILLS.md). Future adapter work should inspect real permitted HTML, then implement discovery, extraction, validation, normalization, and persistence through repositories. Planned CLI commands include `scrape`, `jobs:export`, and `jobs:stats`; they are not registered yet. A future GitHub Actions workflow will run approved collection independently of Vercel with manual/scheduled triggers and Neon secrets. Public deployment requires checking current hosting/database limits and terms.
