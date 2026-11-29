# Database strategy

No database is implemented in the current phase. The future persistence layer
will use SQLAlchemy 2 and a single Alembic migration history behind
provider-independent application services.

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

Phase 1 reads these values from the process environment. It does not load a
`.env` file, create the SQLite file, or connect to either provider.

## Ownership and boundaries

- Use SQLAlchemy 2 for the shared persistence boundary.
- Use Alembic as the only schema migration owner.
- Keep application services independent of SQLite and PostgreSQL specifics.
- Add models, migrations, indexes, pooling, and transactions in their planned
  implementation phases, not now.
