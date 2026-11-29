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
| 9 | Additional Georgian employment sources | Complete |
| 10 | Optional desktop application | Complete |
| 11 | Optional Next.js local website | Complete |

The desktop and website remain optional consumers of the shared vacancy data.
The website is a local-only interface backed by a loopback read-only API; it
does not expose collected vacancies over a public network interface.
