# Jobs.ge source notes

Jobs.ge is the first employment source intended for investigation.

Reference listing URL:

<https://jobs.ge/ge/?page=1&q=&cid=6&lid=1&jid=>

## Current public information reviewed (2026-11-29)

- The [English listing](https://jobs.ge/en/) currently renders job links with
  URLs in the form `/?id=<number>&view=jobs`. Its rendered listing presents
  vacancy title, employer, and date columns. This was observed in a rendered
  page view; a direct vacancy-page fetch was unavailable, so no detail-page
  layout is claimed.
- The [FAQ](https://www.jobs.ge/en/faq/) says Jobs.ge delivers announcements
  and applicants apply directly to employers; it also says expired
  announcements are automatically deleted.
- The [contact page](https://www.jobs.ge/en/contact/) lists `info@jobs.ge` for
  inquiries. The public pages reviewed do not grant explicit authorization for
  systematic automated collection.
- The web research tool could not retrieve `robots.txt` or a terms page. This
  is not evidence that either is absent. Live collection remains disabled until
  current source guidance and authorization are established.

References: [Jobs.ge listing](https://jobs.ge/en/), [FAQ](https://www.jobs.ge/en/faq/),
[Contact](https://www.jobs.ge/en/contact/).

## Historical observations

An earlier investigation reported:

- A native HTTP request returned HTTP 410.
- Standard Playwright Chromium returned HTTP 200 in both headed and headless
  modes.
- Vacancy links were visible in the rendered DOM.

These older request outcomes have not been revalidated. They are not guarantees
of current site behavior, permission, or future availability. This phase used
public web search/rendered information only; JobRadar made no live HTTP or
browser request to Jobs.ge.

## Before integration

Before systematic collection, review current source terms, robots guidance,
applicable law, and any permission requirements. Confirm automated access is
authorized. Do not use a browser to evade HTTP denials, CAPTCHA, authentication,
or other restrictions. The offline `jobs_ge.parse_listing` helper accepts HTML
supplied by its caller, extracts only anchors matching the observed `id` plus
`view=jobs` URL pattern, and preserves displayed anchor text as source title.
It does not infer fields from surrounding layout and has not been validated
against a raw source HTML capture, because none was available or collected.

Keep any eventual Jobs.ge extraction rules in its source adapter. The generic
engine must not contain Jobs.ge-specific paths or selectors.

## JobRadar live check (2026-11-29)

At the user's request, JobRadar made a single Playwright navigation using the
installed Microsoft Edge browser and the declared `JobRadar/0.1.0` user agent.
Both `https://jobs.ge/en/` and the publicly rendered `/en/rss/` route returned
HTTP 410. No vacancies were imported from either response, and the rejected
routes were not retried with a different identity. A separate web research
renderer showed current listing rows, which does not establish that JobRadar's
own request is accepted or that the renderer's cached page is a live response.

Jobs.ge live collection is disabled in the registry. Automatic review rejected
another request after the HTTP 410 responses because changing the client
identity would retry a previously denied URL without documented source
authorization. Keep the offline parser for caller-provided HTML. Re-enable live
collection only with a documented public feed or written authorization.
