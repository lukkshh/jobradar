# Database strategy

The persistence layer uses SQLAlchemy 2 and one Alembic migration history
behind provider-independent application services. Phase 4 implements the
SQLite engine, session scope, initial vacancy table, and `db check`/`db upgrade`
commands. Phase 5 adds optional normalized title, employer, location, category,
IT specialty, technology tags, and a conservative duplicate-candidate key.

## Providers

### SQLite

- Default for local use; no cloud account required.
- Store vacancies persistently for local collection and querying.
- Keep the database file under the configured local data path (ignored by Git).
- Remain usable for a future desktop application.

### Neon PostgreSQL

- Select explicitly for cloud storage and shared access.
- Intended for GitHub Actions and a future Next.js data consumer.
- Use the official Neon guidance for connection strings, pooling, and
  migrations when its phase begins.
- Do not provision a project or connect during Phase 0.

## Planned configuration

```dotenv
DB_PROVIDER=sqlite
SQLITE_PATH=./data/jobradar.db
DATABASE_URL=
```

`DB_PROVIDER` chooses one backend. SQLite is the local default. PostgreSQL
requires an explicit provider selection and `DATABASE_URL`; never silently
fall back to SQLite after a PostgreSQL connection error. Never hardcode or
commit credentials. Load production secrets through the execution environment
or a secret manager.

The CLI loads `.env` without overriding values already present in the process
environment. `.env.example` documents safe local defaults; `.env` is ignored by
Git. Configuration inspection does not create the database or connect.
`db check` opens the configured SQLite database, and `db upgrade` applies the
Alembic schema.

## Ownership and boundaries

- Use SQLAlchemy 2 for the shared persistence boundary.
- Use Alembic as the only schema migration owner.
- Keep application services independent of SQLite and PostgreSQL specifics.
- PostgreSQL remains unsupported by the engine until its provider phase;
  selecting it never falls back to SQLite.
- Normalized fields, classification, and deduplication behavior belong to
  the source-independent domain package. Duplicate keys are indexed candidates,
  not a uniqueness constraint, so a collision does not merge or discard data.
