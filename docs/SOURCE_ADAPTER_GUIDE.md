# Adding a source adapter

No real source is registered. `tests/fixtures/source.ts` is a local-only example using HTML listing pages and an HTML/JSON detail response.

For taxonomy, provide source `category`, `responsibilities`, `requirements`, `qualifications`, and explicit `technologies` only when actually available. The shared classifier handles Georgian and English aliases. A verified adapter may declare `categoryMappings` from exact source labels to JobRadar category IDs; keep the original source label in the job. `filtering` capabilities must be declared only after source-native behavior has been verified. The current runner filters locally, and targeted runs never perform global absence reconciliation. See [TAXONOMY_GUIDE.md](TAXONOMY_GUIDE.md).

1. Review the site's terms, robots.txt, automated-access restrictions, rate limits, and republication rights. Record the approved hosts and allowed content. Do not enable an adapter until this review is complete.
2. Implement `JobSourceAdapter` in `src/scrapers/sources/`. Set a stable slug, display name, HTTPS base URL, `enabled`, and policy. Keep every allowed hostname explicit. Prefer one concurrent request and a conservative delay until source-specific limits are verified.
3. Implement `discover(context)` as an async iterable of `{ externalId, url, changeToken? }`. Return `inventory: 'complete'` only when every active listing in the entire source was enumerated. Category, limited, or uncertain results must be `partial`. Use `context.http`; its discovery page budget is enforced by the runner.
4. Implement `extract(reference, context)` to return structured `RawJob`. Use `context.http` for network requests and Cheerio helpers for HTML. Extract only facts present in source content. A source-specific `normalize` hook is optional; shared normalization and Zod validation always run afterward.
5. Register the adapter in `src/scrapers/engine/registry.ts` after review. Add fixture-based tests for pagination, duplicate IDs, invalid content, changes, errors, and incomplete discovery. Do not put selectors in the engine or HTTP client.

Example shape (fictional; no real website integration):

```ts
const example = {
  slug: 'sample',
  name: 'Sample',
  baseUrl: 'https://sample.example',
  enabled: true,
  policy: {
    approvedHosts: ['sample.example'],
    minimumDelayMs: 2000,
    maxConcurrentRequests: 1,
    requestTimeoutMs: 10000,
    maxRetries: 2,
    maxPagesPerRun: 20,
    maxListingsPerRun: 200,
    refreshAfterMs: 86400000,
    missingGraceRuns: 2,
    robotsReviewed: true,
    republication: 'link-only',
  },
  async discover(context) {
    /* yield source references through context.http */
  },
  async extract(reference, context) {
    /* return source facts through context.http */
  },
} satisfies JobSourceAdapter;
```

The snippet shows the contract and intentionally omits selectors and endpoints. Add imports and real extraction only after inspecting permitted source content. `robotsReviewed` records a human policy review; the engine does not fetch or parse robots.txt. It does not establish legal permission. `republication: 'link-only'` removes source body fields before persistence; a future website must link to the source instead of republishing full content.

The engine uses source ID plus external ID as identity. Provide a stable source ID or a verified canonical URL-derived ID; titles are unsuitable. A change token may skip detail fetches only within the refresh interval. Periodic refresh still occurs. `--force-refresh` bypasses skipping. A complete error-free discovery increments missing counts; only the configured number of consecutive complete runs may deactivate a missing listing. Partial, limited, failed, invalid, or cancelled runs never reconcile absence.

Set `trustExpiryDates: true` only when the source explicitly supplies reliable expiration timestamps. Trusted past timestamps deactivate that listing during persistence; a later refreshed record can reactivate it. Otherwise leave the setting unset. Date-only values remain dates and must not be guessed into timestamps.
