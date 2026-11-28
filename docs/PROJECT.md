# Project

Jobradar is a planned Georgian and English vacancy aggregator. Phase 1 builds only the foundation. Future collection, search, exports, notifications, analytics, and final design are described in [ROADMAP.md](ROADMAP.md).

Local mode uses persistent SQLite and can eventually run a scraper CLI without the website or external accounts. Cloud mode will use a Vercel Next.js site, Neon PostgreSQL, and independent GitHub Actions scraper runs. Both use the same domain and repository interfaces. Branding is in `src/core/config/app.ts`.
