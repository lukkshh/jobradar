import { z } from 'zod';

export const normalizedJobSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    companyName: z.string().trim().min(1).max(300),
    sourceUrl: z.url(),
    description: z.string().max(20000).nullable().default(null),
    responsibilities: z.string().max(10000).nullable().default(null),
    requirements: z.string().max(10000).nullable().default(null),
    qualifications: z.string().max(10000).nullable().default(null),
    technologies: z.string().max(2000).nullable().default(null),
    location: z.string().max(300).nullable().default(null),
    category: z.string().max(200).nullable().default(null),
    employmentType: z.string().max(100).nullable().default(null),
    experienceLevel: z.string().max(100).nullable().default(null),
    remoteStatus: z.string().max(100).nullable().default(null),
    salaryMin: z.number().int().nonnegative().nullable().default(null),
    salaryMax: z.number().int().nonnegative().nullable().default(null),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullable()
      .default(null),
    salaryPeriod: z
      .enum(['hour', 'day', 'week', 'month', 'year'])
      .nullable()
      .default(null),
    salaryOriginalText: z.string().max(1000).nullable().default(null),
    publishedAt: z.iso.datetime({ offset: true }).nullable().default(null),
    expiresAt: z.iso.datetime({ offset: true }).nullable().default(null),
  })
  .refine(
    (job) =>
      job.salaryMin === null ||
      job.salaryMax === null ||
      job.salaryMin <= job.salaryMax,
    {
      message: 'salaryMin must not exceed salaryMax',
    },
  );
export type NormalizedJob = z.infer<typeof normalizedJobSchema>;
