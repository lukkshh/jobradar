# findjobs.ge source notes

## Public crawler interface reviewed (2026-11-29)

The official [crawler page](https://findjobs.ge/crawl/en/) invites crawlers and
researchers, documents /crawl/vacancies/en/1.json, and says crawler pages are
updated hourly. It asks clients to name themselves in User-Agent and follow
robots.txt. The first JSON page has at most 200 vacancy entries and contains
title, company, city, category, pay, dates, excerpt, and source link. The feed
states that it contains no contact details.

JobRadar fetched https://findjobs.ge/robots.txt on 2026-11-29 with
JobRadar/0.1.0. The response allowed /crawl/ for User-agent: *. The live
collector checks this file before requesting the listing endpoint.

The [terms of use](https://findjobs.ge/en/terms/) section 21 welcomes search
engines and assistants, while restricting repeated/systematic extraction or
reuse of substantial parts without written permission and forbidding use to
run a competing job board. JobRadar limits the collector to one user-triggered
request for page 1, imports only title, company, city, source ID, and source
link from each row, and does not publish data or fetch subsequent pages. It
does not import the feed's excerpts, pay, or dates. Do not add scheduled
refreshing, other page numbers, or bulk reuse without written permission.

## Adapter behavior

- Source identifier: findjobs_ge.
- The CLI only accepts the exact documented first-page endpoint over HTTPS.
- The adapter validates JSON shape, unique references, and same-site vacancy
  URLs; malformed and off-site entries are skipped.
- Collection uses the named JobRadar/0.1.0 user agent and does not retry.
- The source link remains the canonical place to read the full vacancy and
  apply.

## References

- [Crawler instructions and feed index](https://findjobs.ge/crawl/en/)
- [Page 1 JSON](https://findjobs.ge/crawl/vacancies/en/1.json)
- [Terms of use](https://findjobs.ge/en/terms/)
- [Robots rules](https://findjobs.ge/robots.txt)
