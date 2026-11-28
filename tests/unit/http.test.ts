import { describe, expect, it, vi } from 'vitest';
import {
  createDestinationGuard,
  isPublicAddress,
} from '../../src/scrapers/http/access-policy';
import { createHttpClient } from '../../src/scrapers/http/client';
import { RateLimiter } from '../../src/scrapers/http/rate-limiter';
import { retryDelay } from '../../src/scrapers/http/retry';
import { fixtureSource } from '../fixtures/source';
import type { ScraperLogger } from '../../src/scrapers/contracts';

const logger: ScraperLogger = { debug() {}, info() {}, warn() {}, error() {} };
const { adapter } = fixtureSource();
const resolver = async () => ['93.184.216.34'];
describe('destination policy', () => {
  it('rejects private addresses, credentials, schemes, ports, hosts, and unsafe redirect targets', async () => {
    expect(isPublicAddress('127.0.0.1')).toBe(false);
    expect(isPublicAddress('169.254.169.254')).toBe(false);
    expect(isPublicAddress('10.0.0.1')).toBe(false);
    expect(isPublicAddress('::1')).toBe(false);
    const guard = createDestinationGuard(adapter.policy, resolver);
    await expect(guard('file:///etc/passwd')).rejects.toThrow();
    await expect(guard('https://other.example.test/')).rejects.toThrow();
    await expect(
      guard('https://user:pass@jobs.example.test/'),
    ).rejects.toThrow();
    await expect(guard('https://jobs.example.test:8443/')).rejects.toThrow();
    await expect(
      createDestinationGuard(adapter.policy, async () => ['127.0.0.1'])(
        'https://jobs.example.test/',
      ),
    ).rejects.toThrow();
  });
});
describe('HTTP client', () => {
  it('reads HTML and JSON, follows approved redirects, and measures requests', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) =>
      new URL(String(input)).pathname === '/redirect'
        ? new Response(null, { status: 302, headers: { location: '/ok' } })
        : new Response('<p>ok</p>', {
            headers: { 'content-type': 'text/html; charset=utf-8' },
          }),
    );
    const client = createHttpClient(adapter.policy, logger, {
      fetchImpl: fetchImpl as typeof fetch,
      resolver,
    });
    expect(await client.getText('https://jobs.example.test/redirect')).toBe(
      '<p>ok</p>',
    );
    expect(client.stats.requests).toBe(2);
  });
  it('rejects external redirects and oversized responses', async () => {
    const redirect = createHttpClient(adapter.policy, logger, {
      resolver,
      fetchImpl: async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://other.example.test/' },
        }),
    });
    await expect(
      redirect.getText('https://jobs.example.test/'),
    ).rejects.toThrow();
    const large = createHttpClient(adapter.policy, logger, {
      resolver,
      maxResponseBytes: 3,
      fetchImpl: async () =>
        new Response('too large', { headers: { 'content-type': 'text/html' } }),
    });
    await expect(
      large.getText('https://jobs.example.test/'),
    ).rejects.toMatchObject({ code: 'RESPONSE_SIZE' });
  });
  it('retries transient failure, obeys Retry-After, and stops on permanent failure', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('busy', { status: 503, headers: { 'retry-after': '0' } }),
      )
      .mockResolvedValue(
        new Response('ok', { headers: { 'content-type': 'text/html' } }),
      );
    const client = createHttpClient(adapter.policy, logger, {
      resolver,
      fetchImpl,
    });
    expect(await client.getText('https://jobs.example.test/')).toBe('ok');
    expect(client.stats.retries).toBe(1);
    expect(retryDelay(1, '2')).toBe(2000);
    const forbidden = createHttpClient(adapter.policy, logger, {
      resolver,
      fetchImpl: async () => new Response('no', { status: 403 }),
    });
    await expect(
      forbidden.getText('https://jobs.example.test/'),
    ).rejects.toMatchObject({ status: 403 });
    expect(forbidden.stats.retries).toBe(0);
    const exhausted = createHttpClient(
      { ...adapter.policy, maxRetries: 1 },
      logger,
      {
        resolver,
        fetchImpl: async () =>
          new Response('busy', {
            status: 503,
            headers: { 'retry-after': '0' },
          }),
      },
    );
    await expect(
      exhausted.getText('https://jobs.example.test/'),
    ).rejects.toMatchObject({ status: 503 });
    expect(exhausted.stats).toMatchObject({ requests: 2, retries: 1 });
  });
  it('handles cancellation and timeouts', async () => {
    const cancelled = new AbortController();
    cancelled.abort();
    const client = createHttpClient(adapter.policy, logger, {
      resolver,
      fetchImpl: async () => new Response('ok'),
    });
    await expect(
      client.getText('https://jobs.example.test/', cancelled.signal),
    ).rejects.toThrow();
    const timed = createHttpClient(
      { ...adapter.policy, requestTimeoutMs: 20, maxRetries: 0 },
      logger,
      {
        resolver,
        fetchImpl: async (_input, init) =>
          new Promise<Response>((_resolve, reject) =>
            init?.signal?.addEventListener(
              'abort',
              () => reject(new Error('aborted')),
              { once: true },
            ),
          ),
      },
    );
    await expect(
      timed.getText('https://jobs.example.test/'),
    ).rejects.toMatchObject({ code: 'TIMEOUT' });
  });
  it('limits concurrency and spacing', async () => {
    vi.useFakeTimers();
    try {
      const limiter = new RateLimiter(100, 1);
      const starts: number[] = [];
      const a = limiter.run(async () => {
        starts.push(Date.now());
        return 1;
      });
      const b = limiter.run(async () => {
        starts.push(Date.now());
        return 2;
      });
      await vi.advanceTimersByTimeAsync(100);
      expect(await Promise.all([a, b])).toEqual([1, 2]);
      expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(100);
    } finally {
      vi.useRealTimers();
    }
  });
});
