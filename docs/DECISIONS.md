# Decisions

- Taxonomy definitions are version-controlled TypeScript. Generated classifications use separate indexed rows so a job can have multiple values; source category text remains separate. Confidence is rule weight, not a probability.
- Targeted CLI scraping filters before persistence and never reconciles absent listings. Unfiltered runs retain the complete-inventory reconciliation rule. Source-native filtering requires verified adapter support before use.
- Reclassification replaces classification rows from retained job fields. Link-only source content is not retained, so offline reclassification can lose description-only evidence. Job and classification writes share one transaction; offline reclassification replaces classification rows in a separate transaction.

- One application and one repository contract serve SQLite and PostgreSQL. Dialect schemas and drivers stay separate because their timestamp and boolean representations differ.
- UUID text IDs permit independent creation and cross-provider consistency. SQLite stores UTC ISO 8601 text; PostgreSQL stores timestamptz. Salaries are integer minor units; unknown values are null. No global uniqueness on normalized company name.
- Neon HTTP with Drizzle handles basic repositories; Phase 2 uses the official Neon driver's non-interactive batched HTTP transactions for related persistence writes. SQLite uses local transactions. Interactive read-modify-write flows use source leases and uniqueness constraints; a future higher-volume design may require a session-capable driver.
- No database query occurs during the static site build. CLI setup performs migrations explicitly.
- Markdown cross-links provide persistent local context without a third-party index or vector service.
- Source adapters must declare full-inventory discovery before absence reconciliation. Two complete runs are the fixture default grace threshold. No failed, limited, partial, or cancelled run expires listings.
- The HTTP guard checks approved hosts, ports, schemes, and DNS results before each fetch/redirect. Native fetch resolves DNS again, leaving a rebinding window; strict deployments need network egress controls or a pinned-address transport. The production registry remains empty until source review.
