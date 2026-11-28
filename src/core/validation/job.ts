import { z } from 'zod';

export const normalizedJobSchema = z
  .object({
    title: z.string().trim().min(1),
    companyName: z.string().trim().min(1),
    sourceUrl: z.url(),
    description: z.string().nullable().default(null),
    location: z.string().nullable().default(null),
    category: z.string().nullable().default(null),
    salaryMin: z.number().int().nonnegative().nullable().default(null),
    salaryMax: z.number().int().nonnegative().nullable().default(null),
    currency: z.string().length(3).nullable().default(null),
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
