import type {
  ScraperHttpClient,
  ScraperLogger,
  SourcePolicy,
} from '../contracts';
import { createDestinationGuard, type Resolver } from './access-policy';
import { RateLimiter } from './rate-limiter';
import { retryDelay, waitFor } from './retry';

export class RequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
    readonly retryAfter?: string | null,
  ) {
    super(message);
  }
}
export interface HttpClientOptions {
  fetchImpl?: typeof fetch;
  resolver?: Resolver;
  headers?: HeadersInit;
  maxResponseBytes?: number;
}
const transient = new Set([408, 429, 502, 503, 504]);

export function createHttpClient(
  policy: SourcePolicy,
  logger: ScraperLogger,
  options: HttpClientOptions = {},
): ScraperHttpClient {
  const guard = createDestinationGuard(policy, options.resolver);
  const limiter = new RateLimiter(
    policy.minimumDelayMs,
    policy.maxConcurrentRequests,
  );
  const fetchImpl = options.fetchImpl ?? fetch;
  const stats = { requests: 0, retries: 0 };
  const maxBytes = options.maxResponseBytes ?? 2_000_000;

  async function single(
    url: string,
    accept: string,
    signal?: AbortSignal,
  ): Promise<{ bytes: Uint8Array; contentType: string }> {
    let current = url;
    for (let redirects = 0; redirects <= 3; redirects++) {
      const target = await guard(current);
      const timeout = AbortSignal.timeout(policy.requestTimeoutMs);
      const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
      const headers = new Headers(options.headers);
      headers.set(
        'User-Agent',
        'Jobradar/0.1 (+https://github.com/lukkshh/jobradar; responsible job indexing)',
      );
      headers.set('Accept', accept);
      if (current !== url) {
        headers.delete('authorization');
        headers.delete('cookie');
      }
      const started = performance.now();
      const outcome = await limiter.run(async () => {
        let response: Response;
        try {
          stats.requests++;
          response = await fetchImpl(target, {
            method: 'GET',
            headers,
            signal: combined,
            redirect: 'manual',
          });
        } catch {
          if (signal?.aborted)
            throw new RequestError('CANCELLED', 'Request cancelled.');
          if (timeout.aborted)
            throw new RequestError('TIMEOUT', 'Request timed out.');
          throw new RequestError('NETWORK', 'Network request failed.');
        }
        logger.debug('http.response', {
          status: response.status,
          durationMs: Math.round(performance.now() - started),
        });
        if (response.status >= 300 && response.status < 400) {
          await response.body?.cancel();
          const location = response.headers.get('location');
          if (!location || redirects === 3)
            throw new RequestError(
              'REDIRECT',
              'Invalid or excessive redirects.',
              response.status,
            );
          return { redirect: new URL(location, target).toString() };
        }
        if (!response.ok) {
          await response.body?.cancel();
          throw new RequestError(
            'HTTP_STATUS',
            `HTTP ${response.status}`,
            response.status,
            response.headers.get('retry-after'),
          );
        }
        const contentType = response.headers.get('content-type') ?? '';
        if (
          !contentType
            .toLowerCase()
            .includes(
              accept === 'application/json'
                ? 'json'
                : accept === 'application/xml'
                  ? 'xml'
                  : 'html',
            )
        ) {
          await response.body?.cancel();
          throw new RequestError(
            'CONTENT_TYPE',
            'Unexpected response content type.',
          );
        }
        const declared = Number(response.headers.get('content-length'));
        if (declared > maxBytes) {
          await response.body?.cancel();
          throw new RequestError('RESPONSE_SIZE', 'Response too large.');
        }
        const chunks: Uint8Array[] = [];
        let total = 0;
        if (response.body) {
          const reader = response.body.getReader();
          try {
            while (true) {
              const item = await reader.read();
              if (item.done) break;
              total += item.value.byteLength;
              if (total > maxBytes)
                throw new RequestError('RESPONSE_SIZE', 'Response too large.');
              chunks.push(item.value);
            }
          } catch (error) {
            if (signal?.aborted)
              throw new RequestError('CANCELLED', 'Request cancelled.');
            if (timeout.aborted)
              throw new RequestError('TIMEOUT', 'Request timed out.');
            throw error;
          } finally {
            if (total > maxBytes) await reader.cancel();
            reader.releaseLock();
          }
        }
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
        return { bytes, contentType };
      }, combined);
      if (outcome.redirect) {
        current = outcome.redirect;
        continue;
      }
      if (outcome.bytes && outcome.contentType !== undefined)
        return { bytes: outcome.bytes, contentType: outcome.contentType };
      throw new RequestError('NETWORK', 'Invalid HTTP result.');
    }
    throw new RequestError('REDIRECT', 'Too many redirects.');
  }

  async function request(
    url: string,
    accept: string,
    signal?: AbortSignal,
  ): Promise<string> {
    for (let attempt = 0; ; attempt++) {
      try {
        const { bytes, contentType } = await single(url, accept, signal);
        const charset =
          /charset=([^;\s]+)/i.exec(contentType)?.[1]?.replaceAll('"', '') ??
          'utf-8';
        try {
          return new TextDecoder(charset, { fatal: true }).decode(bytes);
        } catch {
          throw new RequestError(
            'ENCODING',
            'Unsupported or invalid response encoding.',
          );
        }
      } catch (error) {
        const retryable =
          error instanceof RequestError &&
          (error.code === 'NETWORK' ||
            error.code === 'TIMEOUT' ||
            (error.status !== undefined && transient.has(error.status)));
        if (!retryable || attempt >= policy.maxRetries || signal?.aborted)
          throw error;
        const delay = retryDelay(attempt + 1, error.retryAfter ?? null);
        stats.retries++;
        logger.warn('http.retry', {
          attempt: attempt + 1,
          delayMs: delay,
          code: error.code,
          status: error.status,
        });
        await waitFor(delay, signal);
      }
    }
  }
  return {
    stats,
    getText: (url, signal) => request(url, 'text/html', signal),
    getXml: (url, signal) => request(url, 'application/xml', signal),
    async getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
      return JSON.parse(await request(url, 'application/json', signal)) as T;
    },
  };
}
