# Jobs.ge source notes

Jobs.ge is the first employment source intended for investigation.

Reference listing URL:

<https://jobs.ge/ge/?page=1&q=&cid=6&lid=1&jid=>

## Historical observations

An earlier investigation reported:

- A native HTTP request returned HTTP 410.
- Standard Playwright Chromium returned HTTP 200 in both headed and headless
  modes.
- Vacancy links were visible in the rendered DOM.

These observations are historical and have not been revalidated in this phase.
They are not guarantees of current site behavior, permission, or future
availability. No live request or scrape was performed for this documentation.

## Before integration

Before systematic collection, review current source terms, robots guidance,
applicable law, and any permission requirements. Confirm automated access is
authorized. Do not use a browser to evade HTTP denials, CAPTCHA, authentication,
or other restrictions. If authorized, begin with an offline parser driven by
captured or fixture HTML; do not assume selectors without recorded evidence.

Keep any eventual Jobs.ge extraction rules in its source adapter. The generic
engine must not contain Jobs.ge-specific paths or selectors.
