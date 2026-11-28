# Decisions

- One application and one repository contract serve SQLite and PostgreSQL. Dialect schemas and drivers stay separate because their timestamp and boolean representations differ.
- UUID text IDs permit independent creation and cross-provider consistency. SQLite stores UTC ISO 8601 text; PostgreSQL stores timestamptz. Salaries are integer minor units; unknown values are null. No global uniqueness on normalized company name.
- Neon HTTP with Drizzle handles current one-statement repository operations efficiently. Future multi-statement transactional ingestion requires a transaction-capable connection method and explicit redesign of write boundaries. See the installed Neon skill before that change.
- No database query occurs during the static site build. CLI setup performs migrations explicitly.
- Markdown cross-links provide persistent local context without a third-party index or vector service.
