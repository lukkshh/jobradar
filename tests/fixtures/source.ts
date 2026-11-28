import {
  attribute,
  elementText,
  parseHtml,
  resolveUrl,
} from '../../src/scrapers/html';
import type {
  JobReference,
  JobSourceAdapter,
  RawJob,
  ScraperContext,
} from '../../src/scrapers/contracts';
import type { HttpClientOptions } from '../../src/scrapers/http/client';

export interface FixtureState {
  changed?: boolean;
  omitSecond?: boolean;
  partial?: boolean;
  invalid?: boolean;
  failDetail?: boolean;
  duplicate?: boolean;
  temporaryFailures?: number;
  expired?: boolean;
}
export function fixtureSource(state: FixtureState = {}): {
  adapter: JobSourceAdapter;
  httpOptions: HttpClientOptions;
} {
  const base = 'https://jobs.example.test';
  let failures = 0;
  const adapter: JobSourceAdapter = {
    slug: 'fixture',
    name: 'Fixture source',
    baseUrl: base,
    enabled: true,
    policy: {
      approvedHosts: ['jobs.example.test'],
      minimumDelayMs: 0,
      maxConcurrentRequests: 2,
      requestTimeoutMs: 2000,
      maxRetries: 1,
      maxPagesPerRun: 3,
      maxListingsPerRun: 10,
      refreshAfterMs: 86_400_000,
      missingGraceRuns: 2,
      robotsReviewed: true,
      trustExpiryDates: true,
      republication: 'link-only',
    },
    async discover(context: ScraperContext) {
      const page1 = parseHtml(
        await context.http.getText(`${base}/page/1`, context.signal),
      );
      const first: JobReference[] = [];
      page1('a.job').each((_, element) => {
        const id = page1(element).attr('data-id');
        const href = page1(element).attr('href');
        if (id && href)
          first.push({
            externalId: id,
            url: resolveUrl(base, href),
            changeToken: state.changed ? 'v2' : 'v1',
          });
      });
      async function* references() {
        yield* first;
        if (state.duplicate) yield first[0];
        const page2 = parseHtml(
          await context.http.getText(`${base}/page/2`, context.signal),
        );
        const id = attribute(page2, 'a.job', 'data-id');
        const href = attribute(page2, 'a.job', 'href');
        if (id && href) yield { externalId: id, url: resolveUrl(base, href) };
      }
      return {
        references: references(),
        inventory: state.partial ? ('partial' as const) : ('complete' as const),
      };
    },
    async extract(
      reference: JobReference,
      context: ScraperContext,
    ): Promise<RawJob> {
      if (reference.externalId === '2') {
        const data = await context.http.getJson<{
          title: string;
          company: string;
        }>(reference.url, context.signal);
        return {
          reference,
          title: data.title,
          companyName: data.company,
          expiresAt: state.expired ? '2020-01-01T00:00:00Z' : null,
        };
      }
      const html = parseHtml(
        await context.http.getText(reference.url, context.signal),
      );
      return {
        reference,
        title: elementText(html, 'h1') ?? '',
        companyName: elementText(html, '.company') ?? '',
        location: elementText(html, '.location'),
        description: elementText(html, '.description'),
      };
    },
  };
  const httpOptions: HttpClientOptions = {
    resolver: async () => ['93.184.216.34'],
    fetchImpl: async (input) => {
      const path = new URL(String(input)).pathname;
      if (path === '/page/1')
        return new Response(
          '<a class="job" data-id="1" href="/job/1">First</a>',
          { headers: { 'content-type': 'text/html; charset=utf-8' } },
        );
      if (path === '/page/2')
        return new Response(
          state.omitSecond
            ? '<p>Empty</p>'
            : '<a class="job" data-id="2" href="/job/2">Second</a>',
          { headers: { 'content-type': 'text/html' } },
        );
      if (path === '/job/1') {
        if (state.failDetail)
          return new Response('Denied', {
            status: 403,
            headers: { 'content-type': 'text/html' },
          });
        if (state.temporaryFailures && failures++ < state.temporaryFailures)
          return new Response('Retry', {
            status: 503,
            headers: { 'retry-after': '0' },
          });
        return new Response(
          `<h1>${state.invalid ? '' : state.changed ? 'უფროსი ინჟინერი' : 'ინჟინერი'}</h1><div class="company"> კომპანია </div><div class="location"> თბილისი </div>`,
          { headers: { 'content-type': 'text/html' } },
        );
      }
      if (path === '/job/2')
        return new Response(
          JSON.stringify({ title: 'Designer', company: 'Studio' }),
          { headers: { 'content-type': 'application/json' } },
        );
      return new Response('Missing', { status: 404 });
    },
  };
  return { adapter, httpOptions };
}
