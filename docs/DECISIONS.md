# Architecture decisions

These are planning decisions for future implementation. Revisit them with
evidence when the relevant phase begins.

## D-001 — Python CLI first

JobRadar remains a standalone Python application. Future desktop and Next.js
clients are optional and are not being implemented in the current phases.

## D-002 — Source adapters isolate websites

Each employment website owns its request and extraction details. The generic
collection engine coordinates stages but contains no Jobs.ge-specific
selectors.

## D-003 — Shared SQLAlchemy persistence boundary

Application services depend on repository interfaces. SQLAlchemy 2 implements
the shared persistence layer; provider selection stays behind configuration
and the database adapter.

## D-004 — Local SQLite default, PostgreSQL explicit

SQLite is the default local store. PostgreSQL must be explicitly selected and
configured. A failed PostgreSQL connection must fail clearly and must never
silently switch to SQLite.

## D-005 — Alembic owns schema migrations

Alembic is the sole schema migration system, regardless of the selected
provider.

## D-006 — Prefer HTTP before browser rendering

Use HTTPX for ordinary HTTP requests. Use Playwright only when page rendering
is necessary and permitted by source policy. Neither transport may be used to
evade access controls.

## D-007 — Incremental dependencies

The documented technology stack is a plan, not an instruction to install all
packages now. Introduce dependencies only with the phase that needs them.

## D-008 — Markdown is project knowledge

Keep durable project context in concise, version-controlled Markdown. The
relationships are linked through `PROJECT.md`, `ARCHITECTURE.md`, this decision
log, `DATABASE.md`, source notes, `PROGRESS.md`, and `ROADMAP.md`. No memory
database or application dependency is needed at this scale.

## D-009 — Dependency-free Phase 1 configuration and CLI

Phase 1 uses the Python standard library (`dataclasses`, `pathlib`, environment
variables, and `argparse`) for configuration and CLI commands. The configured
uv launcher currently fails with Windows “Access is denied”; do not work around
that by installing packages with pip or installing another Python. Pydantic
Settings, Typer, and Rich remain planned choices and can be adopted when uv is
available and the user asks for the relevant implementation.
