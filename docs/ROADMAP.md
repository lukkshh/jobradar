# Implementation roadmap

Implement phases incrementally. Finish and commit each phase before moving to
the next phase, following the user's instruction to proceed automatically.

| Phase | Scope | State |
| --- | --- | --- |
| 0 | Agent skills, project rules, and architecture documentation | Complete |
| 1 | Python foundation, configuration, and CLI foundation | Complete |
| 2 | HTTPX and Playwright transport | Complete |
| 3 | Jobs.ge investigation and offline parser; live integration only if authorized | Complete |
| 4 | SQLite, SQLAlchemy, and Alembic | Complete |
| 5 | Vacancy normalization, classification, and deduplication | Complete |
| 6 | CLI scraping, filtering, search, and exports | Complete |
| 7 | Neon PostgreSQL integration | Complete |
| 8 | GitHub Actions automation | Complete |
| 9 | Additional Georgian employment sources | In progress |
| 10 | Optional desktop application | Future option |
| 11 | Optional Next.js website | Future option |

The desktop and website are optional future consumers of the shared vacancy
data; neither is part of the current implementation scope.
