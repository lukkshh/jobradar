import type { NormalizedJob } from '../../core/validation/job';
import type { ClassificationResult } from '../../taxonomy/classifier';
import type {
  JobReference,
  ScrapeError,
  ScrapeResult,
} from '../../scrapers/contracts';

export interface StoredListing {
  id: string;
  jobId: string;
  contentHash: string | null;
  changeToken: string | null;
  lastExtractedAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  missingCount: number;
}
export type SaveOutcome = 'inserted' | 'updated' | 'unchanged' | 'reactivated';
export interface SaveResult {
  action: SaveOutcome;
  expired: boolean;
}
export interface ScrapeStore {
  replaceClassifications(
    jobId: string,
    result: ClassificationResult,
  ): Promise<void>;
  listJobsForReclassification(
    afterId?: string,
    limit?: number,
  ): Promise<{ id: string; job: NormalizedJob }[]>;
  findSourceId(slug: string): Promise<string | null>;
  ensureSource(source: {
    slug: string;
    name: string;
    baseUrl: string;
    enabled: boolean;
  }): Promise<string>;
  acquireLease(
    sourceId: string,
    runId: string,
    now: string,
    ttlMs: number,
  ): Promise<boolean>;
  renewLease(
    sourceId: string,
    runId: string,
    expiresAt: string,
  ): Promise<boolean>;
  releaseLease(sourceId: string, runId: string): Promise<void>;
  startRun(sourceId: string, runId: string, startedAt: string): Promise<void>;
  finishRun(
    sourceId: string,
    result: ScrapeResult,
    finishedAt: string,
  ): Promise<void>;
  recordError(
    sourceId: string,
    runId: string,
    error: ScrapeError,
    at: string,
  ): Promise<void>;
  findListing(
    sourceSlug: string,
    externalId: string,
  ): Promise<StoredListing | null>;
  touchListing(
    sourceId: string,
    externalId: string,
    at: string,
  ): Promise<'unchanged' | 'reactivated'>;
  saveJob(
    sourceId: string,
    reference: JobReference,
    job: NormalizedJob,
    hash: string,
    at: string,
    explicitExpired: boolean,
    classification?: ClassificationResult,
  ): Promise<SaveResult>;
  reconcileMissing(
    sourceId: string,
    seenExternalIds: ReadonlySet<string>,
    graceRuns: number,
    at: string,
  ): Promise<number>;
  close(): void | Promise<void>;
}
