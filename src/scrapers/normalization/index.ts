import { createHash } from 'node:crypto';
import {
  normalizedJobSchema,
  type NormalizedJob,
} from '../../core/validation/job';
import type { RawJob } from '../contracts';

export function cleanText(value: string): string {
  return value.normalize('NFC').replace(/\s+/gu, ' ').trim();
}
export function normalizeUrl(value: string): string {
  const url = new URL(value);
  url.hash = '';
  return url.toString();
}
export function parseTimestamp(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  // Adapters must explicitly convert local source formats before this boundary.
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    )
  )
    throw new Error('Timestamp must contain an explicit timezone.');
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  if (
    new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) !==
    value.slice(0, 10)
  )
    throw new Error('Invalid calendar date.');
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid timestamp.');
  return date.toISOString();
}
export function parseTbilisiTimestamp(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value))
    throw new Error('Expected Georgian local date and time.');
  const iso = `${value.replace(' ', 'T')}:00+04:00`;
  const parsed = parseTimestamp(iso);
  if (!parsed) throw new Error('Invalid Georgian local date and time.');
  return parsed;
}
export function parseDateOnly(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Expected ISO date.');
  const [year, month, day] = value.split('-').map(Number);
  if (
    new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) !==
    value
  )
    throw new Error('Invalid calendar date.');
  return value;
}
export function parseSalaryMinorUnits(
  value: string,
  fractionDigits: number,
): number {
  if (
    !Number.isInteger(fractionDigits) ||
    fractionDigits < 0 ||
    fractionDigits > 3
  )
    throw new Error('Unsupported currency fraction digits.');
  if (!/^\d+(?:\.\d+)?$/.test(value.trim()))
    throw new Error('Salary must be an explicit decimal amount.');
  const [whole, fraction = ''] = value.trim().split('.');
  if (fraction.length > fractionDigits)
    throw new Error('Salary precision exceeds currency precision.');
  const result =
    Number(whole) * 10 ** fractionDigits +
    Number(fraction.padEnd(fractionDigits, '0'));
  if (!Number.isSafeInteger(result))
    throw new Error('Salary amount is too large.');
  return result;
}
export function normalizeJob(raw: RawJob): NormalizedJob {
  const optional = (value?: string | null) =>
    value == null ? null : cleanText(value) || null;
  return normalizedJobSchema.parse({
    title: cleanText(raw.title),
    companyName: cleanText(raw.companyName),
    sourceUrl: normalizeUrl(raw.reference.url),
    description: optional(raw.description),
    responsibilities: optional(raw.responsibilities),
    requirements: optional(raw.requirements),
    qualifications: optional(raw.qualifications),
    technologies: optional(raw.technologies),
    location: optional(raw.location),
    category: optional(raw.category),
    employmentType: optional(raw.employmentType),
    experienceLevel: optional(raw.experienceLevel),
    remoteStatus: optional(raw.remoteStatus),
    salaryMin: raw.salaryMin ?? null,
    salaryMax: raw.salaryMax ?? null,
    currency: raw.currency ? cleanText(raw.currency).toUpperCase() : null,
    salaryPeriod: raw.salaryPeriod ?? null,
    salaryOriginalText: optional(raw.salaryOriginalText),
    publishedAt: parseTimestamp(raw.publishedAt),
    expiresAt: parseTimestamp(raw.expiresAt),
  });
}
export function contentHash(job: NormalizedJob): string {
  const stable = [
    job.title,
    job.companyName,
    job.description,
    job.responsibilities,
    job.requirements,
    job.qualifications,
    job.technologies,
    job.location,
    job.category,
    job.employmentType,
    job.experienceLevel,
    job.remoteStatus,
    job.salaryMin,
    job.salaryMax,
    job.currency,
    job.salaryPeriod,
    job.salaryOriginalText,
    job.publishedAt,
    job.expiresAt,
  ];
  return createHash('sha256').update(JSON.stringify(stable)).digest('hex');
}
