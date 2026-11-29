# Project

JobRadar is a standalone Python-first application for aggregating job vacancies
from Georgian employment websites. It starts with Jobs.ge investigation and is
intended to cover all job categories, with detailed IT role and technology
filters. Vacancy text may be Georgian or English; source data and normalized
data should remain traceable.

## Product goals

- Collect and normalize vacancies from independently implemented source
  adapters.
- Detect duplicates and update stored vacancy records.
- Offer a local Python CLI for collection and querying.
- Support a local SQLite database and an explicitly configured Neon PostgreSQL
  database through one application-facing database abstraction.
- Support scheduled collection through GitHub Actions.
- Keep future desktop and Next.js applications as optional consumers of the
  data, outside the current scope.

## Planned CLI

The eventual CLI is expected to provide help; collection filtered by source,
category, location, role, or technology plus a dry-run mode; vacancy listing,
search, statistics, and export; and a database health check. Example command
groups include `scrape`, `jobs list`, `jobs search`, `jobs stats`, `jobs
export`, and `db check`. These are design notes, not placeholder
implementations. Keep command handlers thin and delegate to reusable services.

## Current phase

Phases 0–11 are complete. The optional Tkinter desktop client and local Next.js
website use the existing vacancy services. The website calls a read-only API
bound only to loopback and is not a public web service. The CLI imports local
HTML and supports the documented findjobs.ge crawler feed. Jobs.ge live
collection remains offline-only. See
[Progress](PROGRESS.md) and [Roadmap](ROADMAP.md).
