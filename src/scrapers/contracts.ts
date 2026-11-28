import type { NormalizedJob } from '../core/validation/job';

export interface JobReference {
  externalId: string;
  url: string;
  changeToken?: string;
}
export interface RawJob {
  reference: JobReference;
  title: string;
  companyName: string;
  description?: string | null;
  responsibilities?: string | null;
  requirements?: string | null;
  qualifications?: string | null;
  technologies?: string | null;
  location?: string | null;
  category?: string | null;
  employmentType?: string | null;
  experienceLevel?: string | null;
  remoteStatus?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency?: string | null;
  salaryPeriod?: 'hour' | 'day' | 'week' | 'month' | 'year' | null;
  salaryOriginalText?: string | null;
  publishedAt?: string | null;
  expiresAt?: string | null;
}
export interface SourcePolicy {
  approvedHosts: readonly string[];
  allowHttp?: boolean;
  minimumDelayMs: number;
  maxConcurrentRequests: number;
  requestTimeoutMs: number;
  maxRetries: number;
  maxPagesPerRun: number;
  maxListingsPerRun: number;
  refreshAfterMs: number;
  missingGraceRuns: number;
  robotsReviewed: boolean;
  trustExpiryDates?: boolean;
  republication: 'link-only' | 'summary-permitted';
}
export interface ScraperLogger {
  debug(event: string, fields?: Record<string, unknown>): void;
  info(event: string, fields?: Record<string, unknown>): void;
  warn(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
}
export interface ScraperHttpClient {
  getText(url: string, signal?: AbortSignal): Promise<string>;
  getXml(url: string, signal?: AbortSignal): Promise<string>;
  getJson<T = unknown>(url: string, signal?: AbortSignal): Promise<T>;
  readonly stats: { requests: number; retries: number };
}
export interface ScraperContext {
  http: ScraperHttpClient;
  logger: ScraperLogger;
  signal: AbortSignal;
  runId: string;
  policy: SourcePolicy;
}
export interface Discovery {
  references: AsyncIterable<JobReference>;
  /** Only complete means the entire active inventory was discovered. */
  inventory: 'complete' | 'partial';
}
export interface JobSourceAdapter {
  readonly slug: string;
  readonly name: string;
  readonly baseUrl: string;
  readonly enabled: boolean;
  readonly policy: SourcePolicy;
  /** Native filters may be used only after their source behavior is verified. */
  readonly filtering?: {
    verified: true;
    categories?: readonly string[];
    roles?: readonly string[];
  };
  readonly categoryMappings?: Readonly<Record<string, readonly string[]>>;
  discover(context: ScraperContext): Promise<Discovery>;
  extract(reference: JobReference, context: ScraperContext): Promise<RawJob>;
  normalize?(raw: RawJob): NormalizedJob;
}
export type ScrapeRunStatus =
  'running' | 'completed' | 'partial' | 'failed' | 'cancelled';
export interface ScrapeError {
  sourceUrl?: string;
  code: string;
  message: string;
}
export interface ScrapeStats {
  discovered: number;
  unique: number;
  duplicates: number;
  attempted: number;
  extracted: number;
  skipped: number;
  filtered: number;
  invalid: number;
  inserted: number;
  updated: number;
  unchanged: number;
  reactivated: number;
  expired: number;
  failed: number;
  httpRequests: number;
  retries: number;
  durationMs: number;
}
export interface ScrapeResult {
  source: string;
  runId: string;
  status: ScrapeRunStatus;
  discoveryComplete: boolean;
  stats: ScrapeStats;
  errors: ScrapeError[];
  dryRun: boolean;
}
