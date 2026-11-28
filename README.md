# Jobradar

Foundation, reusable scraper engine, and multilingual taxonomy for a general Georgian vacancy aggregator. **Phase 2:** the fixture-tested engine, classifier, and targeted CLI exist, but no real employment website adapter, vacancy search, export, final design, or scheduled collection exists yet.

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

`pnpm dev`, `build`, `start`, `setup`, `lint`, `format`, `format:check`, `typecheck`, `test`, `db:migrate`, `db:check`, `db:studio`, and `scrape`. Migrations are provider-specific under `migrations/`; run `pnpm db:migrate` after pulling schema changes. For PostgreSQL migrations use a direct Neon connection string where required; application reads may use a pooled string.

`pnpm scrape --help` lists options. `pnpm scrape --list-sources` currently reports no registered sources; `pnpm scrape --json` returns `[]`. `--source SLUG`, `--dry-run`, `--limit N`, `--force-refresh`, `--verbose`, and `--json` are implemented. Exit codes: 0 success or no sources, 1 partial, 2 failed/invalid invocation, 130 cancelled. JSON results use stdout; diagnostics use stderr. `--source jobs-ge` currently fails because that adapter does not exist.

## Design and next steps

Targeted options for `pnpm scrape` are `--category ID`, `--role ID`, `--skills ID,ID`, `--match all|any`, `--seniority ID`, `--employment ID`, and `--remote`. For example, `pnpm scrape --role backend --skills dotnet,csharp --match all`. These filters restrict persistence and never trigger global absence reconciliation. Use `pnpm taxonomy:list --type skills` to inspect IDs and `pnpm reclassify --dry-run` to preview offline reclassification. See [TAXONOMY_GUIDE.md](docs/TAXONOMY_GUIDE.md).

See [PROJECT.md](docs/PROJECT.md), [ARCHITECTURE.md](docs/ARCHITECTURE.md), [DATABASE.md](docs/DATABASE.md), [ROADMAP.md](docs/ROADMAP.md), [SKILLS.md](docs/SKILLS.md), and [SOURCE_ADAPTER_GUIDE.md](docs/SOURCE_ADAPTER_GUIDE.md). Future adapter work must inspect real permitted source content and access terms before implementing selectors. `jobs:export` and `jobs:stats` remain planned. A future GitHub Actions workflow will run approved collection independently of Vercel with manual/scheduled triggers and Neon secrets. Public deployment requires checking current hosting/database limits and terms.
