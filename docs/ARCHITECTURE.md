# Architecture

`src/taxonomy` owns versioned industry, category, specialization, role, skill, technology, seniority, employment, and work-arrangement definitions. Its deterministic classifier consumes normalized jobs independently of adapters, Next.js, and database drivers. The runner applies optional validated filters after classification and before persistence. Filtered runs skip global absence reconciliation. Both database adapters store multi-value classifications in `job_classifications`; the original source category remains on the job. Offline reclassification reads retained jobs and replaces classification rows without new listings. See [TAXONOMY_GUIDE.md](TAXONOMY_GUIDE.md).

`src/core` owns configuration and validation. `src/scrapers/contracts.ts` defines source adapters. The registry selects approved adapters; the runner streams discovery, validates and deduplicates references, bounds extraction work, normalizes and hashes content, then calls `ScrapeStore`. HTTP access control, retries, rate limiting, and Cheerio helpers are independent of source selectors. `src/database/repositories` defines domain-facing operations; dialect-specific adapters own transactions and leases. `src/cli` runs independently of Next.js. `src/app` remains a minimal web shell and health route.

Flow: approved source adapter → shared HTTP and validation engine → `ScrapeStore` → selected database. The website reads already stored records. No request handler runs a scraper. The production registry is empty until a real source passes policy review. See [SOURCE_ADAPTER_GUIDE.md](SOURCE_ADAPTER_GUIDE.md).

See [DATABASE.md](DATABASE.md) for provider boundaries and [DECISIONS.md](DECISIONS.md) for reasoning.
