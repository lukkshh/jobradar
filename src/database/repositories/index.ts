export interface SourceRecord {
  id: string;
  slug: string;
  name: string;
  baseUrl: string;
  isEnabled: boolean;
}
export interface CompanyRecord {
  id: string;
  name: string;
  normalizedName: string;
  website: string | null;
}
export interface JobRecord {
  id: string;
  title: string;
  companyId: string | null;
  description: string | null;
  location: string | null;
  category: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
}
export interface JobListingRecord {
  id: string;
  jobId: string;
  sourceId: string;
  externalId: string;
  sourceUrl: string;
}
export interface Repositories {
  sources: {
    create(input: Omit<SourceRecord, 'id'>): Promise<SourceRecord>;
    findBySlug(slug: string): Promise<SourceRecord | null>;
  };
  companies: {
    create(input: Omit<CompanyRecord, 'id'>): Promise<CompanyRecord>;
  };
  jobs: { create(input: Omit<JobRecord, 'id'>): Promise<JobRecord> };
  listings: {
    create(input: Omit<JobListingRecord, 'id'>): Promise<JobListingRecord>;
    findBySourceExternal(
      sourceId: string,
      externalId: string,
    ): Promise<JobListingRecord | null>;
  };
}
