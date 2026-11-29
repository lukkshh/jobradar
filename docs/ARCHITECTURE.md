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
Keep the engine generic: each source adapter owns its selectors, request
details, and extraction. Application services must not depend on a specific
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
check`, `db upgrade`, local-file `scrape`, `jobs list`, `jobs stats`, and
`jobs export`. The `scrape` command parses a local HTML file only and performs
no network request. The CLI loads `.env` without overriding process
environment values. `config check` validates values without touching the
filesystem or connecting to a database; `config show` never prints
`DATABASE_URL`. Database commands currently support SQLite only.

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
