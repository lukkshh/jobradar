# Implementation roadmap

Implement phases incrementally. A phase is not authorization to start later
phases; wait for the user to request the next scope.

| Phase | Scope | State |
| --- | --- | --- |
| 0 | Agent skills, project rules, and architecture documentation | Complete |
| 1 | Python foundation, configuration, and CLI foundation | Complete |
| 2 | HTTPX and Playwright transport | Planned |
| 3 | Jobs.ge investigation and offline parser; live integration only if authorized | Planned |
| 4 | SQLite, SQLAlchemy, and Alembic | Planned |
| 5 | Vacancy normalization, classification, and deduplication | Planned |
| 6 | CLI scraping, filtering, search, and exports | Planned |
| 7 | Neon PostgreSQL integration | Planned |
| 8 | GitHub Actions automation | Planned |
| 9 | Additional Georgian employment sources | Planned |
| 10 | Optional desktop application | Future option |
| 11 | Optional Next.js website | Future option |

The desktop and website are optional future consumers of the shared vacancy
data; neither is part of the current implementation scope.
