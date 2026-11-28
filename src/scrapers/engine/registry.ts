import { z } from 'zod';
import type { JobSourceAdapter, SourcePolicy } from '../contracts';
import { getTaxon } from '../../taxonomy/definitions';

export const sourcePolicyDefaults: Omit<
  SourcePolicy,
  'approvedHosts' | 'robotsReviewed'
> = {
  minimumDelayMs: 2000,
  maxConcurrentRequests: 1,
  requestTimeoutMs: 10000,
  maxRetries: 2,
  maxPagesPerRun: 20,
  maxListingsPerRun: 200,
  refreshAfterMs: 86_400_000,
  missingGraceRuns: 2,
  republication: 'link-only',
};

const policySchema = z.object({
  approvedHosts: z.array(z.string().min(1)).min(1),
  allowHttp: z.boolean().optional(),
  minimumDelayMs: z.number().int().min(0),
  maxConcurrentRequests: z.number().int().min(1).max(8),
  requestTimeoutMs: z.number().int().min(100).max(120000),
  maxRetries: z.number().int().min(0).max(5),
  maxPagesPerRun: z.number().int().min(1),
  maxListingsPerRun: z.number().int().min(1),
  refreshAfterMs: z.number().int().min(0),
  missingGraceRuns: z.number().int().min(1),
  robotsReviewed: z.literal(true),
  trustExpiryDates: z.boolean().optional(),
  republication: z.enum(['link-only', 'summary-permitted']),
});

export class SourceRegistry {
  private readonly adapters = new Map<string, JobSourceAdapter>();

  register(adapter: JobSourceAdapter): void {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(adapter.slug))
      throw new Error('Invalid source slug.');
    if (this.adapters.has(adapter.slug))
      throw new Error(`Duplicate source: ${adapter.slug}`);
    policySchema.parse(adapter.policy);
    const base = new URL(adapter.baseUrl);
    if (
      base.username ||
      base.password ||
      !['https:', 'http:'].includes(base.protocol)
    )
      throw new Error('Invalid source base URL.');
    if (base.protocol === 'http:' && !adapter.policy.allowHttp)
      throw new Error('HTTP requires an explicit source policy.');
    if (!adapter.policy.approvedHosts.includes(base.hostname))
      throw new Error('Base host must be approved.');
    if (adapter.filtering) {
      if (adapter.filtering.verified !== true)
        throw new Error('Native filtering must be verified.');
      for (const id of adapter.filtering.categories ?? [])
        if (!getTaxon('categories', id))
          throw new Error(`Unknown native category: ${id}`);
      for (const id of adapter.filtering.roles ?? [])
        if (!getTaxon('roles', id))
          throw new Error(`Unknown native role: ${id}`);
    }
    for (const ids of Object.values(adapter.categoryMappings ?? {}))
      for (const id of ids)
        if (!getTaxon('categories', id))
          throw new Error(`Unknown mapped category: ${id}`);
    this.adapters.set(adapter.slug, adapter);
  }

  get(slug: string): JobSourceAdapter {
    const adapter = this.adapters.get(slug);
    if (!adapter) throw new Error(`Unknown source: ${slug}`);
    return adapter;
  }
  list(): JobSourceAdapter[] {
    return [...this.adapters.values()];
  }
  enabled(): JobSourceAdapter[] {
    return this.list().filter((adapter) => adapter.enabled);
  }
  select(slugs?: readonly string[]): JobSourceAdapter[] {
    return slugs ? slugs.map((slug) => this.get(slug)) : this.enabled();
  }
}

/** Real source adapters are registered here only after policy review. */
export const productionRegistry = new SourceRegistry();
