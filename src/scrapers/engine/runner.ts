import { randomUUID } from 'node:crypto';
import { z, ZodError } from 'zod';
import { normalizedJobSchema } from '../../core/validation/job';
import type { ScrapeStore } from '../../database/repositories/scrape';
import type {
  JobReference,
  JobSourceAdapter,
  ScrapeError,
  ScrapeResult,
  ScrapeStats,
  ScraperContext,
  ScraperHttpClient,
} from '../contracts';
import {
  createHttpClient,
  RequestError,
  type HttpClientOptions,
} from '../http/client';
import { DestinationError } from '../http/access-policy';
import { contentHash, normalizeJob, normalizeUrl } from '../normalization';
import { createLogger } from '../logging';
import { SourceRegistry } from './registry';
import {
  classifyJob,
  hasFilter,
  matchesFilter,
  validateFilter,
  type JobFilter,
} from '../../taxonomy/classifier';

const referenceSchema = z.object({
  externalId: z.string().trim().min(1).max(500),
  url: z.url().max(2000),
  changeToken: z.string().max(500).optional(),
});
export interface RunOptions {
  dryRun?: boolean;
  limit?: number;
  forceRefresh?: boolean;
  verbose?: boolean;
  json?: boolean;
  signal?: AbortSignal;
  failFast?: boolean;
  filter?: JobFilter;
}
export interface RunnerDependencies {
  store?: ScrapeStore;
  httpOptions?: HttpClientOptions;
  now?: () => Date;
}
const emptyStats = (): ScrapeStats => ({
  discovered: 0,
  unique: 0,
  duplicates: 0,
  attempted: 0,
  extracted: 0,
  skipped: 0,
  filtered: 0,
  invalid: 0,
  inserted: 0,
  updated: 0,
  unchanged: 0,
  reactivated: 0,
  expired: 0,
  failed: 0,
  httpRequests: 0,
  retries: 0,
  durationMs: 0,
});
function classify(error: unknown): ScrapeError {
  if (error instanceof RequestError || error instanceof DestinationError)
    return { code: error.code, message: error.message };
  if (error instanceof ZodError)
    return {
      code: 'VALIDATION',
      message: error.issues
        .map((issue) => issue.path.join('.') || 'record')
        .join(', '),
    };
  return {
    code: 'INTERNAL',
    message: 'Unexpected adapter or database failure.',
  };
}
function validateReference(
  reference: JobReference,
  adapter: JobSourceAdapter,
): JobReference {
  const parsed = referenceSchema.parse(reference);
  const url = new URL(parsed.url);
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    (url.protocol === 'http:' && !adapter.policy.allowHttp) ||
    url.username ||
    url.password ||
    !adapter.policy.approvedHosts.includes(url.hostname) ||
    (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80'))
  )
    throw new DestinationError('Reference destination is not approved.');
  return { ...parsed, url: normalizeUrl(url.toString()) };
}

export async function runSource(
  adapter: JobSourceAdapter,
  options: RunOptions = {},
  dependencies: RunnerDependencies = {},
): Promise<ScrapeResult> {
  const started = performance.now();
  const now = dependencies.now ?? (() => new Date());
  const runId = randomUUID();
  const stats = emptyStats();
  const errors: ScrapeError[] = [];
  const logger = createLogger(adapter.slug, runId, options);
  const controller = new AbortController();
  const signal = options.signal
    ? AbortSignal.any([options.signal, controller.signal])
    : controller.signal;
  const http = createHttpClient(
    adapter.policy,
    logger,
    dependencies.httpOptions,
  );
  const context: ScraperContext = {
    http,
    logger,
    signal,
    runId,
    policy: adapter.policy,
  };
  const store = dependencies.store;
  const targeted = hasFilter(options.filter);
  if (!options.dryRun && !store)
    throw new Error('Persistent run requires a database store.');
  let sourceId: string | null = null;
  let leaseHeld = false;
  let runStarted = false;
  let discoveryComplete = false;
  let fatal = false;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  const seen = new Set<string>();
  const pending = new Set<Promise<void>>();
  const report = async (error: ScrapeError, sourceUrl?: string) => {
    const record = { ...error, sourceUrl };
    errors.push(record);
    stats.failed++;
    logger.error('scrape.error', { code: error.code, sourceUrl });
    if (runStarted && sourceId) {
      try {
        await store!.recordError(sourceId, runId, record, now().toISOString());
      } catch {
        errors.push({
          code: 'ERROR_PERSISTENCE',
          message: 'Could not persist scrape error.',
        });
        logger.error('scrape.error_persistence_failed');
      }
    }
  };
  try {
    if (!adapter.enabled) throw new Error('Source is disabled.');
    if (options.filter) validateFilter(options.filter);
    if (
      options.limit !== undefined &&
      (!Number.isSafeInteger(options.limit) || options.limit < 1)
    )
      throw new Error('Limit must be a positive integer.');
    if (!options.dryRun) {
      sourceId = await store!.ensureSource({
        slug: adapter.slug,
        name: adapter.name,
        baseUrl: adapter.baseUrl,
        enabled: adapter.enabled,
      });
      leaseHeld = await store!.acquireLease(
        sourceId,
        runId,
        now().toISOString(),
        180_000,
      );
      if (!leaseHeld) throw new Error('Another run holds the source lease.');
      await store!.startRun(sourceId, runId, now().toISOString());
      runStarted = true;
      heartbeat = setInterval(() => {
        void store!
          .renewLease(
            sourceId!,
            runId,
            new Date(now().getTime() + 180_000).toISOString(),
          )
          .then((owned) => {
            if (!owned) {
              fatal = true;
              controller.abort();
            }
          })
          .catch(() => {
            fatal = true;
            controller.abort();
          });
      }, 60_000);
    }
    let discoveryRequests = 0;
    const discoveryHttp: ScraperHttpClient = {
      stats: http.stats,
      getText(url, requestSignal) {
        if (++discoveryRequests > adapter.policy.maxPagesPerRun)
          throw new Error('Discovery page limit exceeded.');
        return http.getText(url, requestSignal ?? signal);
      },
      getXml(url, requestSignal) {
        if (++discoveryRequests > adapter.policy.maxPagesPerRun)
          throw new Error('Discovery page limit exceeded.');
        return http.getXml(url, requestSignal ?? signal);
      },
      getJson(url, requestSignal) {
        if (++discoveryRequests > adapter.policy.maxPagesPerRun)
          throw new Error('Discovery page limit exceeded.');
        return http.getJson(url, requestSignal ?? signal);
      },
    };
    const discovery = await adapter.discover({
      ...context,
      http: discoveryHttp,
    });
    const effectiveLimit = Math.min(
      options.limit ?? Infinity,
      adapter.policy.maxListingsPerRun,
    );
    let limited = false;
    const processReference = async (input: JobReference) => {
      let reference: JobReference;
      try {
        reference = validateReference(input, adapter);
      } catch (error) {
        stats.invalid++;
        await report(classify(error));
        return;
      }
      if (seen.has(reference.externalId)) {
        stats.duplicates++;
        return;
      }
      seen.add(reference.externalId);
      stats.unique++;
      try {
        if (signal.aborted)
          throw new RequestError('CANCELLED', 'Run cancelled.');
        const existing = store
          ? await store.findListing(adapter.slug, reference.externalId)
          : null;
        const fresh =
          existing?.lastExtractedAt &&
          now().getTime() - Date.parse(existing.lastExtractedAt) <
            adapter.policy.refreshAfterMs;
        const unchangedToken =
          !reference.changeToken ||
          reference.changeToken === existing?.changeToken;
        const knownExpired =
          adapter.policy.trustExpiryDates &&
          existing?.expiresAt &&
          Date.parse(existing.expiresAt) <= now().getTime();
        if (
          existing &&
          fresh &&
          unchangedToken &&
          !knownExpired &&
          !options.forceRefresh &&
          !targeted
        ) {
          stats.skipped++;
          if (!options.dryRun && sourceId) {
            if (signal.aborted)
              throw new RequestError('CANCELLED', 'Run cancelled.');
            const outcome = await store!.touchListing(
              sourceId,
              reference.externalId,
              now().toISOString(),
            );
            stats[outcome]++;
          } else stats[existing.isActive ? 'unchanged' : 'reactivated']++;
          return;
        }
        stats.attempted++;
        const raw = await adapter.extract(reference, context);
        stats.extracted++;
        const validated = normalizedJobSchema.parse(
          adapter.normalize ? adapter.normalize(raw) : normalizeJob(raw),
        );
        const classification = classifyJob(validated, adapter.categoryMappings);
        if (targeted && !matchesFilter(classification, options.filter!)) {
          stats.filtered++;
          return;
        }
        const normalized =
          adapter.policy.republication === 'link-only'
            ? {
                ...validated,
                description: null,
                responsibilities: null,
                requirements: null,
                qualifications: null,
                technologies: null,
              }
            : validated;
        validateReference(
          { externalId: reference.externalId, url: normalized.sourceUrl },
          adapter,
        );
        const hash = contentHash(normalized);
        const explicitExpired = Boolean(
          adapter.policy.trustExpiryDates &&
          normalized.expiresAt &&
          Date.parse(normalized.expiresAt) <= now().getTime(),
        );
        if (signal.aborted)
          throw new RequestError('CANCELLED', 'Run cancelled.');
        if (options.dryRun) {
          stats[
            existing
              ? !existing.isActive && !explicitExpired
                ? 'reactivated'
                : existing.contentHash === hash
                  ? 'unchanged'
                  : 'updated'
              : 'inserted'
          ]++;
          if (explicitExpired && (!existing || existing.isActive))
            stats.expired++;
        } else {
          const outcome = await store!.saveJob(
            sourceId!,
            reference,
            normalized,
            hash,
            now().toISOString(),
            explicitExpired,
            classification,
          );
          stats[outcome.action]++;
          if (outcome.expired) stats.expired++;
        }
      } catch (error) {
        if (error instanceof ZodError) stats.invalid++;
        if (
          error instanceof RequestError &&
          (error.status === 401 || error.status === 403)
        ) {
          fatal = true;
          controller.abort();
        }
        await report(classify(error), reference.url);
      }
    };
    try {
      for await (const reference of discovery.references) {
        if (signal.aborted) break;
        if (
          stats.unique >= effectiveLimit ||
          stats.discovered >= adapter.policy.maxListingsPerRun
        ) {
          limited = true;
          break;
        }
        stats.discovered++;
        const task = processReference(reference).finally(() =>
          pending.delete(task),
        );
        pending.add(task);
        if (pending.size >= adapter.policy.maxConcurrentRequests)
          await Promise.race(pending);
      }
      await Promise.all(pending);
      discoveryComplete =
        discovery.inventory === 'complete' &&
        !limited &&
        !(options.limit !== undefined && stats.unique >= effectiveLimit) &&
        !(stats.unique >= adapter.policy.maxListingsPerRun) &&
        !signal.aborted;
    } catch (error) {
      await Promise.allSettled(pending);
      throw error;
    }
    if (
      discoveryComplete &&
      !targeted &&
      errors.length === 0 &&
      !options.dryRun &&
      sourceId
    ) {
      stats.expired += await store!.reconcileMissing(
        sourceId,
        seen,
        adapter.policy.missingGraceRuns,
        now().toISOString(),
      );
    }
  } catch (error) {
    if (!signal.aborted) {
      fatal = true;
      await report(classify(error));
    }
  } finally {
    if (heartbeat) clearInterval(heartbeat);
    stats.httpRequests = http.stats.requests;
    stats.retries = http.stats.retries;
    stats.durationMs = Math.round(performance.now() - started);
  }
  const status = fatal
    ? 'failed'
    : signal.aborted
      ? 'cancelled'
      : errors.length || !discoveryComplete
        ? 'partial'
        : 'completed';
  const result: ScrapeResult = {
    source: adapter.slug,
    runId,
    status,
    discoveryComplete,
    stats,
    errors,
    dryRun: Boolean(options.dryRun),
  };
  if (runStarted && sourceId) {
    try {
      await store!.finishRun(sourceId, result, now().toISOString());
    } finally {
      if (leaseHeld) await store!.releaseLease(sourceId, runId);
    }
  } else if (leaseHeld && sourceId) await store!.releaseLease(sourceId, runId);
  logger.info('scrape.finished', {
    status,
    durationMs: stats.durationMs,
    discovered: stats.discovered,
  });
  return result;
}

export async function runSelected(
  registry: SourceRegistry,
  options: RunOptions & { sources?: readonly string[] },
  store?: ScrapeStore,
  httpOptions?: HttpClientOptions,
): Promise<ScrapeResult[]> {
  const results: ScrapeResult[] = [];
  for (const adapter of registry.select(options.sources)) {
    let result: ScrapeResult;
    try {
      result = await runSource(adapter, options, { store, httpOptions });
    } catch {
      result = {
        source: adapter.slug,
        runId: randomUUID(),
        status: 'failed',
        discoveryComplete: false,
        stats: emptyStats(),
        errors: [
          { code: 'INTERNAL', message: 'Source run failed unexpectedly.' },
        ],
        dryRun: Boolean(options.dryRun),
      };
    }
    results.push(result);
    if (options.failFast && result.status === 'failed') break;
    if (options.signal?.aborted) break;
  }
  return results;
}
