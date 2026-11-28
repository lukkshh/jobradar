# Progress

Phase 2 extension: the taxonomy, deterministic classifier, targeted filtering, and offline reclassification are implemented. SQLite fixture tests cover classifications, targeted-run lifecycle safety, and repeated reclassification. The two database providers have equivalent taxonomy schema and migrations. Live PostgreSQL integration remains unverified without an isolated `TEST_DATABASE_URL`. See [TAXONOMY_GUIDE.md](TAXONOMY_GUIDE.md).

Phase 2 reusable scraper engine is implemented with a fixture-only source. The production source registry is empty. Local integration covers insertion, idempotency, changes, dry run, leases, lifecycle safety, cancellation, and rollback. PostgreSQL code passes static checks; live integration remains unverified without a dedicated `TEST_DATABASE_URL`.

No real employment website adapter, public deployment, cloud resource, or scheduled job exists. Phase 3 requires explicit approval. See [ROADMAP.md](ROADMAP.md).
