import type { NormalizedJob } from '@/core/validation/job';

export interface JobReference {
  externalId: string;
  url: string;
}
export interface RawJob {
  reference: JobReference;
  title: string;
  companyName: string;
  html?: string;
  description?: string;
}
export interface JobSourceAdapter {
  readonly slug: string;
  readonly baseUrl: string;
  discover(): AsyncIterable<JobReference>;
  extract(reference: JobReference): Promise<RawJob>;
  normalize(raw: RawJob): NormalizedJob;
}
export type ScrapeRunStatus = 'running' | 'completed' | 'partial' | 'failed';
export interface ScrapeError {
  sourceUrl?: string;
  code: string;
  message: string;
}
export interface ScrapeResult {
  status: ScrapeRunStatus;
  discoveredCount: number;
  errors: ScrapeError[];
}
