# Architecture

`src/core` owns configuration and validation. `src/scrapers/contracts.ts` defines future source adapters without implementing extraction. `src/database/repositories` defines domain-facing operations; dialect-specific Drizzle schemas and adapters live below `src/database`. `src/cli` runs independently of Next.js. `src/app` is a minimal web shell and health route.

Flow for future collection: approved source adapter → central fetch/rate-limit/validation engine → shared repositories → selected database. The website reads already stored records. No request handler runs a scraper.

See [DATABASE.md](DATABASE.md) for provider boundaries and [DECISIONS.md](DECISIONS.md) for reasoning.
