import { describe, expect, it } from 'vitest';
import { normalizedJobSchema } from '../../src/core/validation/job';
import {
  classifyJob,
  matchesFilter,
  validateFilter,
} from '../../src/taxonomy/classifier';

const job = (title: string, details: Record<string, unknown> = {}) =>
  normalizedJobSchema.parse({
    title,
    companyName: 'Fixture Company',
    sourceUrl: 'https://jobs.example.test/1',
    ...details,
  });
const ids = (
  title: string,
  details: Record<string, unknown> = {},
  type = 'skills',
) =>
  classifyJob(job(title, details))
    .classifications.filter((c) => c.type === type)
    .map((c) => c.taxonomyId);

describe('deterministic multilingual taxonomy', () => {
  it('matches exact technology names and punctuation without substrings', () => {
    expect(
      ids('JavaScript developer', {
        requirements: 'React, Next.js, C# and .NET',
      }),
    ).toEqual(
      expect.arrayContaining([
        'javascript',
        'react',
        'nextjs',
        'csharp',
        'dotnet',
      ]),
    );
    expect(
      ids('JavaScript developer', {
        requirements: 'reaction to JavaScript; example.net; MySQL',
      }),
    ).not.toEqual(expect.arrayContaining(['java', 'react', 'dotnet', 'sql']));
    expect(
      ids('Go to market manager', {
        description: 'We go to market with C level executives.',
      }),
    ).not.toEqual(expect.arrayContaining(['go', 'c']));
    expect(
      ids('Backend developer', { requirements: 'PHP Laravel and Golang' }),
    ).toEqual(expect.arrayContaining(['php', 'laravel', 'go']));
  });
  it('detects roles from context, not one technology mention', () => {
    expect(
      ids('Frontend Developer', { requirements: 'React' }, 'roles'),
    ).toContain('frontend');
    expect(
      ids('Backend Developer', { requirements: 'React' }, 'roles'),
    ).toContain('backend');
    expect(
      ids(
        'Full-Stack Developer',
        { requirements: 'React and Next.js' },
        'roles',
      ),
    ).toContain('fullstack');
    expect(
      ids('Product Manager', { requirements: 'React' }, 'roles'),
    ).not.toContain('frontend');
    expect(
      ids('Product Manager', { requirements: 'React' }, 'categories'),
    ).not.toContain('it');
    expect(
      ids('ფრონტენდ დეველოპერი', { requirements: 'React და Next.js' }, 'roles'),
    ).toContain('frontend');
  });
  it('supports nontechnical, multiple, and unknown categories', () => {
    expect(ids('ბუღალტერი', {}, 'categories')).toContain('finance');
    expect(ids('Finance Software Engineer', {}, 'categories')).toEqual(
      expect.arrayContaining(['finance', 'software']),
    );
    expect(ids('Mystery coordinator', {}, 'categories')).toEqual([]);
    expect(
      ids(
        'Mystery coordinator',
        { description: 'It is a helpful role.' },
        'categories',
      ),
    ).not.toContain('it');
    const mapped = classifyJob(
      job('Mystery coordinator', { category: 'Accounts & Audit' }),
      { 'Accounts & Audit': ['finance'] },
    );
    expect(mapped.classifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'categories', taxonomyId: 'finance' }),
      ]),
    );
  });
  it('keeps explicit experience separate from seniority and detects arrangements', () => {
    const result = classifyJob(
      job('Backend Developer', {
        requirements: 'At least 5 years of experience.',
        remoteStatus: 'Hybrid',
        employmentType: 'Full-time',
      }),
    );
    expect(result.experience[0]).toMatchObject({
      minYears: 5,
      preferred: false,
      mandatory: true,
    });
    expect(
      result.classifications.filter((c) => c.type === 'seniority'),
    ).toHaveLength(0);
    expect(result.classifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'arrangements', taxonomyId: 'hybrid' }),
        expect.objectContaining({
          type: 'employment',
          taxonomyId: 'full-time',
        }),
      ]),
    );
    expect(ids('Senior Backend Developer', {}, 'seniority')).toContain(
      'senior',
    );
    expect(
      ids(
        'Remote server engineer',
        { description: 'Maintain remote servers.' },
        'arrangements',
      ),
    ).not.toContain('remote');
    expect(
      ids(
        'Backend Developer',
        { description: 'Remote work is available; maintain remote servers.' },
        'arrangements',
      ),
    ).toContain('remote');
  });
  it('applies all and any skill modes and validates identifiers', () => {
    const result = classifyJob(
      job('Frontend Developer', { requirements: 'React and Next.js' }),
    );
    expect(
      matchesFilter(result, { skills: ['react', 'nextjs'], match: 'all' }),
    ).toBe(true);
    expect(
      matchesFilter(result, { skills: ['react', 'angular'], match: 'all' }),
    ).toBe(false);
    expect(
      matchesFilter(result, { skills: ['react', 'angular'], match: 'any' }),
    ).toBe(true);
    expect(() => validateFilter({ skills: ['imaginary'] })).toThrow(
      'Unknown skills identifier',
    );
  });
});
