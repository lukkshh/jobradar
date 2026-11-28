import {
  normalizedJobSchema,
  type NormalizedJob,
} from '../../core/validation/job';

export function jobFromRow(row: Record<string, unknown>): NormalizedJob {
  return normalizedJobSchema.parse({
    title: row.title,
    companyName: row.company_name,
    sourceUrl: row.source_url,
    description: row.description,
    responsibilities: row.responsibilities,
    requirements: row.requirements,
    qualifications: row.qualifications,
    technologies: row.technologies,
    location: row.location,
    category: row.category,
    employmentType: row.employment_type,
    experienceLevel: row.experience_level,
    remoteStatus: row.remote_status,
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    currency: row.currency,
    salaryPeriod: row.salary_period,
    salaryOriginalText: row.salary_original_text,
    publishedAt: row.published_at
      ? new Date(String(row.published_at)).toISOString()
      : null,
    expiresAt: row.expires_at
      ? new Date(String(row.expires_at)).toISOString()
      : null,
  });
}
