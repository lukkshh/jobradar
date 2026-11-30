# Progress

## Phase 0 — agent skills, project rules, and architecture

- [x] Discover and install reviewed Codex-compatible project skills.
- [x] Establish project and Windows environment rules in `AGENTS.md`.
- [x] Document project objectives, architecture, database strategy, decisions,
  Jobs.ge history, and roadmap.
- [x] Verify the Python module entry point with the official system Python.

`python -m jobradar` printed `JobRadar is ready.` with `PYTHONPATH=src`. The
project-prescribed `uv run python -m jobradar` could not start because Windows
denied `uv.exe` with “Access is denied”. This is an environment blocker, not a
Python module error.

No scraping, database models, migrations, classification, GUI, web application,
or cloud resource has been implemented or provisioned.

## Phase 1 — Python foundation, configuration, and CLI (complete)

- [x] Add typed environment configuration for the planned SQLite and
  PostgreSQL provider settings.
- [x] Add a module CLI with help/version and real `config check` and
  `config show` behavior. The check does not connect to a database; displayed
  settings hide the PostgreSQL URL.
- [x] Smoke-check help, version, SQLite configuration, and secret-safe
  PostgreSQL configuration display with the official system Python.

Phase 1 uses only the standard library. `uv.exe` remains blocked by Windows, so
Pydantic Settings, Typer, and Rich were deferred rather than installed through
another package manager. Automated config/CLI tests are deferred until the
required uv module-based test command can run.

## Phase 2 — HTTPX and Playwright transport (complete)

- [x] Add HTTPX async transport with timeouts, bounded connections, redirect
  handling, and explicit resource cleanup.
- [x] Add Playwright async transport with isolated browser contexts, navigation
  timeout, and explicit page/context/browser cleanup.
- [x] Add shared response and sanitized transport error types.
- [x] Configure HTTPX and Playwright runtime dependencies through uv.
- [x] Verify Ruff and Pyright.

No browser binaries were installed and no live network requests were made.
Source-specific collection, selectors, retries, and rate limits remain for
later phases; neither transport attempts to evade access controls.

The browser transport was subsequently updated to use standard Playwright
Chromium without a browser-channel or user-agent override. It supports headed
and headless launch, applies a configurable per-instance navigation interval
(2 seconds by default), uses bounded navigation timeouts, propagates
cancellation, and closes each page and browser context on completion or error.
Its local fixture-server checks passed for rendered HTML, rate limiting,
navigation timeout, cancellation/reuse, and headed launch configuration. HTTPX
remains a separate transport; findjobs.ge explicitly selects HTTP and Jobs.ge
selects browser while live collection remains disabled. Playwright 1.65.2 and
its Chromium browser were already present in the project environment. This
environment blocks launching `uv.exe` with Windows "Access is denied", so no
additional uv install/sync was performed.

## Phase 3 — Jobs.ge investigation and offline parser (complete)

- [x] Review the current public listing, FAQ, and contact page; record evidence
  and the absence of explicit automated-collection authorization in
  `sources/JOBS_GE.md`.
- [x] Add an offline parser limited to vacancy anchors matching the observed
  source URL parameters. It preserves source titles and does not infer employer
  or dates from unverified markup.
- [x] Keep all live HTTP/browser collection disabled.
- [x] Organize shared transport modules under `transport/` and source-specific
  code under `sources/<source>/`.

The parser has not been validated against raw Jobs.ge HTML. `robots.txt` and a
terms page could not be retrieved with the available web research tool. No
live request or scrape was made. Live integration requires further review of
current guidance and explicit authorization.

## Phase 4 — SQLite, SQLAlchemy, and Alembic (complete)

- [x] Add the SQLite SQLAlchemy engine, session factory, transaction scope,
  and source-neutral vacancy model.
- [x] Add the initial Alembic migration and CLI `db check`/`db upgrade`
  commands. PostgreSQL selection fails clearly until its later phase.
- [x] Add ignored local `.env` defaults and tracked `.env.example`; the CLI
  loads dotenv values without overriding the process environment.
- [x] Verify Ruff and Pyright.
- [x] Verify migration, database health, and config CLI commands using the
  project module execution convention.

Smart App Control blocked SQLAlchemy's prebuilt C extension. SQLAlchemy was
rebuilt from source through uv with its optional C extensions disabled; Smart
App Control remained enabled. SQLite migration and health commands then passed.
No PostgreSQL connection or cloud resource was used.

## Phase 5 — Vacancy normalization, classification, and deduplication (complete)

- [x] Add Unicode NFC and whitespace normalization while preserving source
  text and Georgian characters without transliteration.
- [x] Add deterministic, explainable broad category, IT specialty, and
  technology matching. Unrecognized titles remain `unknown` for review.
- [x] Add a conservative cross-source duplicate key requiring both normalized
  title and employer; source identity remains independently unique.
- [x] Extend vacancy persistence and add the second Alembic migration.
- [x] Verify Ruff, Pyright, the migration, database health, and configuration
  CLI commands.

Classification is a rule-based first pass from supplied title/description,
not an exhaustive Georgian labor taxonomy. Employer and location stay optional;
duplicate candidates are surfaced by key and are not automatically merged.

## Phase 6 — CLI collection, filtering, search, and exports (complete)

- [x] Add offline `scrape --source jobs_ge --html-file ...` import with source
  identity upsert. The command never makes a network request.
- [x] Add `jobs list` filters for text, source, category, IT specialty,
  location, technology, and result limit.
- [x] Add source/category statistics and CSV/JSON exports with Georgian-safe
  UTF-8 output.
- [x] Verify Ruff, Pyright, CLI help, and a temporary end-to-end local fixture
  flow covering migration, import, filtering, statistics, and CSV export.

Live collection remains disabled pending source authorization. The fixture
flow used a temporary database and files, which were removed after verification.

## Phase 7 — Neon PostgreSQL integration (complete)

- [x] Add an explicit PostgreSQL engine using the pure-Python pg8000 driver.
- [x] Require encrypted TLS with certificate/hostname verification, bounded
  pooling, stale-connection checks, and no silent SQLite fallback.
- [x] Keep Alembic migrations on direct connections and reject Neon pooler
  hostnames for schema upgrades.
- [x] Document provider configuration in `.env.example` without adding secrets.
- [x] Verify Ruff, Pyright, and provider-neutral CLI configuration behavior.

No Neon project, branch, or credential was available. No cloud resource was
created and no PostgreSQL connection or migration was attempted. Runtime
connectivity still requires a user-selected project and its connection URL.

## Phase 8 — GitHub Actions automation (complete)

- [x] Add CI for pushes to `main`, pull requests, and manual dispatch on Linux
  and Windows runners.
- [x] Select official Python 3.13 and configure uv to use only runner Python,
  with downloads disabled.
- [x] Run pytest, Ruff, Pyright, and module-based CLI/configuration checks.
- [x] Build SQLAlchemy without optional C extensions so Windows Application
  Control can remain enabled.

The workflow uses read-only repository permissions and no secrets, browser
binaries, live source requests, or cloud database connections. The hosted
workflow itself will run after this branch is pushed to GitHub.

## Phase 9 - Additional Georgian employment sources (complete)

- [x] Add a shared source adapter contract and registry with per-source
  parsing and URL policies.
- [x] Add a findjobs.ge adapter for the officially documented public crawler
  JSON endpoint, restricted to the first 200-vacancy page.
- [x] Check findjobs.ge robots.txt before collection and use the named
  JobRadar/0.1.0 crawler identity. The adapter makes no retries or scheduled
  requests and imports only vacancy title, company, city, and source link.
- [x] Keep Jobs.ge available as an offline HTML parser. Live collection stays
  disabled after direct HTTP 410 responses; automatic review rejected a repeat
  request because the project has no documented source authorization.
- [x] Add offline tests for source parsing, URL limits, collection, and
  transport identity.
- [x] Verify live collection from findjobs.ge page 1: 200 vacancies added to
  the configured local SQLite database.

Ruff, Pyright, and pytest passed using the official Python 3.13 executable in
.venv. The uv launcher remains blocked by Windows Application Control, which
remains enabled.

## Phase 10 - Optional desktop application (complete)

- [x] Add a standard-library Tkinter desktop command over the configured
  vacancy database.
- [x] Reuse the existing search service and provide source selection, text
  search, vacancy details, and a user-clicked source link.
- [x] Keep collection outside the UI and add no runtime dependencies.
- [x] Verify parser help, test query-filter construction, and run Ruff,
  Pyright, and pytest on the official Windows Python installation.

Tkinter 8.6 is available in the system Python. The GUI window was not launched
in this non-interactive session; its query integration is covered through the
shared service and unit tests.

## Phase 11 - Optional local website (complete)

- [x] Add a loopback-only, read-only JSON API that reuses the vacancy query
  service and accepts bounded search, source, location, and page-size filters.
- [x] Restrict serialized source links to HTTPS URLs on the registered source
  hosts; reject API mutations and disable response caching.
- [x] Add an optional Next.js local search page with query and source filters,
  vacancy details, and user-clicked original listing links.
- [x] Keep the website server-side connected to the local API; bind both
  development and production servers to 127.0.0.1 and add no external assets.
- [x] Verify the production build, 19 Python tests, Ruff, and Pyright.

The production build completed with Next.js 16.2.0, Node.js 26.13.1, and
React 19.2.0. The Python tests cover API filtering, serialization, and its
loopback HTTP behavior. The site remains an optional local interface. Jobs.ge
live collection was subsequently enabled under its current permissive robots
rules and five-second crawl delay; see the source investigation below.

## Jobs.ge browser scraper update (2026-11-30)

- [x] Verify the current `/ge/` listing and one detail page with standard
  Playwright Chromium; both returned HTTP 200 at their requested URLs.
- [x] Verify `robots.txt` allows `User-agent: *` outside excluded admin/client
  paths and specifies a five-second crawl delay.
- [x] Add a Pydantic vacancy model, rendered listing/detail extraction,
  category and page query support, and a `jobs-ge` CLI path with JSON output.
- [x] Apply the robots check and five-second interval to live navigation.

Ordinary HTTPX could not be compared in this environment: the socket was
blocked locally with Windows `WinError 10013`, before an HTTP response. The
existing `uv.exe` is also blocked by Windows Application Control, and the
existing environment does not have Pydantic; `uv.lock` synchronization and
full CLI collection remain unverified here.
