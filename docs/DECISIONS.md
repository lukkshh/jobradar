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
is necessary and permitted by source policy. Playwright uses standard Chromium
without identity overrides. A source may pin its transport; a denial never
triggers automatic browser fallback. Neither transport may be used to evade
access controls.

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
variables, and `argparse`) for configuration and CLI commands. At that time,
the configured uv launcher failed with Windows “Access is denied”; dependencies
were not installed through pip and no alternate Python was installed. Later
phases use uv as the dependency manager. Pydantic Settings, Typer, and Rich
remain optional planned choices.

## D-010 — No live collection without source authorization

The CLI's initial collection command accepts a local HTML file and performs no
network access. Do not enable live source requests until current source rules
and explicit automated-access authorization are documented for that source.

## D-011 — pg8000 for the PostgreSQL provider

Use SQLAlchemy's pg8000 dialect for PostgreSQL. The pure-Python driver avoids
the native extension blocked by the current Windows Application Control policy.
Require verified TLS and use a direct connection for migrations; keep the
database provider explicit and never fall back to SQLite.

## D-012 — CI uses only runner Python

GitHub Actions installs official Python 3.13 on Linux and Windows, then configures
uv to use only that system interpreter and never download another Python. CI
uses module execution and builds SQLAlchemy without optional native extensions
for compatibility with Windows Application Control.

## D-013 — Source-specific live collection

Enable live collection only for a documented public endpoint, with the
source's stated crawler identity and current robots rules. Keep extraction in
the source adapter, reject URLs outside the documented endpoint, and stop on
HTTP errors without changing identity or retrying. The findjobs.ge adapter is
limited to its first published crawler page. Jobs.ge uses standard Chromium,
checks its current robots rules, and follows the published five-second crawl
delay; ordinary HTTP's prior 410 is not retried or worked around.

## D-014 — Optional desktop uses Tkinter

Implement the optional desktop client with the Python standard library and
reuse the existing vacancy query service. The UI only searches locally stored
data; collection remains in the CLI/source adapters. Opening a source listing
requires a user click.

## D-015 - Optional website stays local

The Next.js website is an optional local vacancy browser. It calls a read-only
Python API bound exclusively to loopback and does not expose vacancy data or a
database connection publicly. The Python CLI and database remain usable without
Node.js or the website.
