# Database strategy

The persistence layer uses SQLAlchemy 2 and one Alembic migration history
behind provider-independent application services. Phase 4 implements the
SQLite engine, session scope, initial vacancy table, and `db check`/`db upgrade`
commands. Phase 5 adds optional normalized title, employer, location, category,
IT specialty, technology tags, and a conservative duplicate-candidate key.
Phase 7 adds the explicit PostgreSQL provider using SQLAlchemy's pg8000 dialect.

## Providers

### SQLite

- Default for local use; no cloud account required.
- Store vacancies persistently for local collection and querying.
- Keep the database file under the configured local data path (ignored by Git).
- Remain usable for a future desktop application.

### Neon PostgreSQL

- Select explicitly for cloud storage and shared access.
- Intended for GitHub Actions and a future Next.js data consumer.
- Use TLS with server certificate verification.
- Use a direct, non-pooled URL for schema migrations; a pooled URL may serve
  ordinary application connections.
- Do not provision a Neon project without the user's explicit project choice.

## Planned configuration

```dotenv
DB_PROVIDER=sqlite
SQLITE_PATH=./data/jobradar.db
DATABASE_URL=
```

`DB_PROVIDER` chooses one backend. SQLite is the local default. PostgreSQL
requires an explicit provider selection and `DATABASE_URL`; never silently
fall back to SQLite after a PostgreSQL connection error. The PostgreSQL driver
uses TLS with certificate and hostname verification. `db upgrade` rejects
Neon pooled hostnames; use a direct URL for migrations. Never hardcode or
commit credentials. Load production secrets through the execution environment
or a secret manager.

The CLI loads `.env` without overriding values already present in the process
environment. `.env.example` documents safe local defaults; `.env` is ignored by
Git. Configuration inspection does not create the database or connect.
`db check` opens the selected database, and `db upgrade` applies the Alembic
schema. For Neon, provide the project-specific `DATABASE_URL`; migrations
require its direct hostname, not a `-pooler` hostname. The repo does not create
or select a Neon project.

## Ownership and boundaries

- Use SQLAlchemy 2 for the shared persistence boundary. The PostgreSQL engine
  uses the pure-Python pg8000 driver to avoid native extension policy conflicts
  in the Windows environment.
- Use Alembic as the only schema migration owner.
- Keep application services independent of SQLite and PostgreSQL specifics.
- Selecting PostgreSQL never falls back to SQLite.
- Normalized fields, classification, and deduplication behavior belong to
  the source-independent domain package. Duplicate keys are indexed candidates,
  not a uniqueness constraint, so a collision does not merge or discard data.
