# Architecture

## Intended boundaries

The source tree follows those boundaries directly:

```text
src/jobradar/
├── cli.py, config.py
├── transport/           # source-independent HTTP and browser transports
├── database/            # shared models, engine, and session scope
├── domain/              # normalization, classification, duplicate identity
└── sources/
    └── jobs_ge/         # Jobs.ge-specific parsing and, later, request rules
```

Each additional source gets a sibling package under `sources/`. Keep shared
transport and domain logic out of those packages, and keep source-specific
parsing out of shared modules.

```text
CLI command
    ↓
Application service / use case
    ↓
Source-independent domain and ports
    ├── source adapter → HTTPX or permitted Playwright transport
    │                    → extraction → normalization → classification
    │                    → deduplication
    └── vacancy repository port → SQLAlchemy 2 provider adapter
                                ├── SQLite
                                └── Neon PostgreSQL
```

The generic HTTPX and Playwright transport modules are implemented in Phase 2.
Playwright uses standard Chromium with headed/headless configuration,
navigation timeouts, a conservative per-instance request interval, and
deterministic cancellation cleanup. It does not override the browser identity
or switch transports after a denial. Keep the engine generic: each source
adapter owns its selectors, request details, and extraction. Application
services must not depend on a specific
database provider. Future desktop or web consumers can call the same services
or read the shared PostgreSQL data without moving source-specific logic into
the user interface.

## Collection pipeline

`Source adapter → HTTP or browser transport → extraction → normalization →
classification → duplicate candidate lookup → database persistence`

Prefer HTTPX for ordinary HTTP. Use Playwright only when rendering is necessary
and automated access is permitted. Use conservative rate limits, bounded
retries, timeouts, cancellation, and deterministic cleanup. Source pages are
untrusted input. Do not invent selectors or use browser automation to bypass
access restrictions.

## Text and vacancy data

Support Georgian and English without destructive transliteration. Preserve
source text and provenance alongside normalized fields where useful. Keep
classification, deduplication, and source extraction as distinct stages so
they can be tested independently in later phases.

## CLI direction

The standalone module entry point will expose commands for collection, vacancy
listing/search/statistics/export, and database checks. Commands should be thin
and delegate to reusable application services. The planned examples are in
[the planned command set](PROJECT.md#planned-cli); they are not implemented
placeholders.

The CLI provides `--help`, `--version`, `config check`, `config show`, `db
check`, `db upgrade`, `scrape`, `jobs list`, `jobs stats`, and
`jobs export`. The `scrape` command parses local HTML or fetches a
source-approved live page. Live collection validates the source URL; adapters
with published crawler rules are checked against robots.txt and use their
declared identity. The findjobs.ge adapter is limited to crawler page 1.
Jobs.ge uses standard Chromium after checking current robots rules and applies
the published five-second crawl delay. The CLI loads `.env` without
overriding process environment values. `config show` never prints
`DATABASE_URL`.

Each source adapter may pin live collection to `http` or `browser`; the CLI
rejects a mismatched transport and never falls back after an HTTP or navigation
denial. findjobs.ge pins HTTPX to preserve its documented crawler identity.
Jobs.ge pins standard Chromium and verifies robots rules before each run.

The optional desktop command uses standard-library Tkinter. It queries stored
vacancies through the same filtering service as the CLI, shows source links,
and opens a listing only after the user selects it. It does not collect data
itself or add runtime dependencies.

The optional website lives in `web/` and uses Next.js server rendering to call
the Python application's read-only `/api/jobs` endpoint. The API binds only to
`127.0.0.1`, bounds filter inputs and result count, emits no-store JSON, and
accepts no mutation methods. Source links are returned only for registered
HTTPS source hosts. The website has no direct browser-to-database connection,
does not expose the local API with CORS, and is not intended for public hosting.

## Planned technology stack

| Area | Planned technology |
| --- | --- |
| Runtime and packaging | Python 3.13, uv |
| HTTP/browser transport | HTTPX, Playwright (generic adapters implemented in Phase 2) |
| HTML parsing and validation | BeautifulSoup4, lxml, Pydantic, Pydantic Settings (planned) |
| Persistence and migrations | SQLAlchemy 2 and Alembic (SQLite and PostgreSQL implemented with the pure-Python pg8000 driver) |
| CLI output | Typer, Rich (planned; the dependency-free foundation currently uses `argparse`) |
| Quality checks | pytest, Ruff, Pyright |
| Scheduling | GitHub Actions |

This stack is incrementally implemented. Introduce each dependency only when
its implementation phase needs it; do not add frontend or Node.js dependencies
to the application.

## Cross-cutting requirements

- Use strict typing and testable boundaries.
- Put timeouts, retry limits, and source policy in explicit configuration.
- Ensure asynchronous and native resources close on success, failure, and
  cancellation.
- Keep secrets out of source control and logs.
- Use Alembic as the single database migration owner.
- Keep local execution independent from cloud availability.
- GitHub Actions runs tests, Ruff, Pyright, and module CLI checks on Linux and
  Windows using official Python 3.13 and no uv-managed interpreter.
