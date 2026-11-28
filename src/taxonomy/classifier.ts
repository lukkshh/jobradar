import type { NormalizedJob } from '../core/validation/job';
import {
  taxonomy,
  taxonomyVersion,
  softwareRoleIds,
  technicalRoleIds,
  type Taxon,
  type TaxonomyType,
} from './definitions';

export interface Classification {
  taxonomyId: string;
  type: TaxonomyType;
  confidence: number;
  evidence: { field: string; alias: string }[];
  method: 'rules';
  version: string;
}
export interface ExperienceRequirement {
  minYears: number;
  maxYears: number | null;
  preferred: boolean;
  mandatory: boolean;
  evidence: string;
}
export interface ClassificationResult {
  version: string;
  classifications: Classification[];
  experience: ExperienceRequirement[];
}
const clean = (s: string) =>
  s.normalize('NFC').toLocaleLowerCase('en-US').replace(/\s+/gu, ' ');
function matches(text: string, alias: string): boolean {
  const escaped = clean(alias)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s+');
  return new RegExp(
    `(?<![\\p{L}\\p{N}.])${escaped}(?![\\p{L}\\p{N}])`,
    'iu',
  ).test(clean(text));
}
function findAlias(text: string, taxon: Taxon): string | undefined {
  const aliases = taxon.ambiguous ? taxon.aliases.slice(1) : taxon.aliases;
  return [...aliases]
    .sort((a, b) => b.length - a.length)
    .find((alias) => matches(text, alias));
}
function detected(
  type: TaxonomyType,
  taxon: Taxon,
  fields: [string, string, number][],
): Classification | null {
  const evidence: Classification['evidence'] = [];
  let score = 0;
  for (const [field, text, weight] of fields) {
    const alias = findAlias(text, taxon);
    if (alias) {
      evidence.push({ field, alias });
      score = Math.max(score, weight);
    }
  }
  return score >= 0.6
    ? {
        taxonomyId: taxon.id,
        type,
        confidence: score,
        evidence,
        method: 'rules',
        version: taxonomyVersion,
      }
    : null;
}
export function classifyJob(
  job: NormalizedJob,
  sourceCategoryMappings: Readonly<Record<string, readonly string[]>> = {},
): ClassificationResult {
  const title = job.title;
  const category = job.category ?? '';
  const description = job.description ?? '';
  const responsibilities = job.responsibilities ?? '';
  const requirements = job.requirements ?? '';
  const qualifications = job.qualifications ?? '';
  const explicit = job.technologies ?? '';
  const classifications: Classification[] = [];
  const add = (value: Classification | null) => {
    if (
      value &&
      !classifications.some(
        (c) => c.type === value.type && c.taxonomyId === value.taxonomyId,
      )
    )
      classifications.push(value);
  };
  for (const entry of taxonomy.categories) {
    if (entry.id === 'other') continue;
    const explicitIt = (text: string) =>
      /\bIT\b/u.test(text) ||
      /information technology|ინფორმაციული ტექნოლოგიები|საინფორმაციო ტექნოლოგიები/iu.test(
        text,
      ) ||
      text.trim().toLocaleLowerCase('en-US') === 'it';
    const fields: [string, string, number][] =
      entry.id === 'it'
        ? [
            ['title', explicitIt(title) ? title : '', 0.88],
            ['sourceCategory', explicitIt(category) ? category : '', 0.92],
          ]
        : [
            ['title', title, 0.88],
            ['sourceCategory', category, 0.92],
            ['responsibilities', responsibilities, 0.7],
            ['description', description, 0.62],
          ];
    const found = detected('categories', entry, fields);
    add(found);
    if (found) add({ ...found, type: 'industries' });
  }
  for (const id of sourceCategoryMappings[category] ?? []) {
    if (!taxonomy.categories.some((entry) => entry.id === id)) continue;
    const mapped = {
      taxonomyId: id,
      type: 'categories' as const,
      confidence: 0.88,
      evidence: [{ field: 'sourceCategoryMapping', alias: category }],
      method: 'rules' as const,
      version: taxonomyVersion,
    };
    add(mapped);
    add({ ...mapped, type: 'industries' });
  }
  for (const entry of taxonomy.roles) {
    const found = detected('roles', entry, [
      ['title', title, 0.96],
      ['sourceCategory', category, 0.8],
      ['responsibilities', responsibilities, 0.72],
    ]);
    add(found);
    if (found) add({ ...found, type: 'specializations' });
  }
  const inferredRoles = classifications
    .filter((c) => c.type === 'roles')
    .map((c) => c.taxonomyId);
  if (inferredRoles.some((id) => technicalRoleIds.has(id))) {
    for (const id of inferredRoles.some((role) => softwareRoleIds.has(role))
      ? ['it', 'software']
      : ['it']) {
      const entry = taxonomy.categories.find((t) => t.id === id)!;
      add({
        taxonomyId: id,
        type: 'categories',
        confidence: 0.78,
        evidence: [{ field: 'role', alias: 'technical job role' }],
        method: 'rules',
        version: taxonomyVersion,
      });
      add({
        taxonomyId: entry.id,
        type: 'industries',
        confidence: 0.78,
        evidence: [{ field: 'role', alias: 'technical job role' }],
        method: 'rules',
        version: taxonomyVersion,
      });
    }
  }
  for (const entry of taxonomy.skills) {
    const found = detected('skills', entry, [
      ['title', title, 0.9],
      ['explicitTechnologies', explicit, 0.98],
      ['requirements', requirements, 0.86],
      ['qualifications', qualifications, 0.8],
      ['description', description, 0.72],
    ]);
    add(found);
    if (found && taxonomy.technologies.some((t) => t.id === entry.id))
      add({ ...found, type: 'technologies' });
  }
  const levelFields: [string, string, number][] = [
    ['title', title, 0.95],
    ['sourceExperience', job.experienceLevel ?? '', 0.9],
  ];
  for (const entry of taxonomy.seniority)
    add(detected('seniority', entry, levelFields));
  for (const entry of taxonomy.employment)
    add(
      detected('employment', entry, [
        ['sourceEmployment', job.employmentType ?? '', 0.95],
        ['title', title, 0.85],
        ['description', description, 0.65],
      ]),
    );
  for (const entry of taxonomy.arrangements) {
    const remoteInfrastructure =
      entry.id === 'remote' &&
      /remote\s+(?:server|system|infrastructure|technology|access)/iu.test(
        title,
      );
    const arrangementDescription =
      entry.id === 'remote'
        ? /remote\s+(?:work|job|position)|work\s+remotely|work\s+from\s+home|დისტანციური\s+მუშაობა|სახლიდან\s+მუშაობა/iu.test(
            description,
          )
          ? description
          : ''
        : description;
    add(
      detected('arrangements', entry, [
        ['sourceArrangement', job.remoteStatus ?? '', 0.96],
        ['title', remoteInfrastructure ? '' : title, 0.9],
        ['description', arrangementDescription, 0.7],
      ]),
    );
  }
  const experience: ExperienceRequirement[] = [];
  const experienceText = [requirements, qualifications, description].join(' ');
  const pattern =
    /(?:at least|min(?:imum)?|მინიმუმ)?\s*(\d{1,2})(?:\s*(?:-|–|to|დან)\s*(\d{1,2}))?\s*(?:\+\s*)?(?:years?|წელი|წლის)\s*(?:of\s+)?(?:experience|გამოცდილება|გამოცდილების)?/giu;
  for (const match of experienceText.matchAll(pattern)) {
    const value = match[0].trim();
    const minYears = Number(match[1]);
    const maxYears = match[2] ? Number(match[2]) : null;
    if (
      minYears > 40 ||
      (maxYears !== null && (maxYears > 40 || maxYears < minYears))
    )
      continue;
    const preceding = experienceText.slice(
      Math.max(0, (match.index ?? 0) - 35),
      match.index ?? 0,
    );
    const preferred = /prefer|nice to have|სასურველ/iu.test(preceding);
    experience.push({
      minYears,
      maxYears,
      preferred,
      mandatory:
        !preferred &&
        /requir|must|მოთხოვ|აუცილებელ|at least|min(?:imum)?|მინიმუმ/iu.test(
          `${preceding} ${value}`,
        ),
      evidence: value,
    });
  }
  return { version: taxonomyVersion, classifications, experience };
}

export interface JobFilter {
  categories?: string[];
  roles?: string[];
  skills?: string[];
  seniority?: string[];
  employment?: string[];
  remote?: boolean;
  match?: 'all' | 'any';
}
export function validateFilter(filter: JobFilter): JobFilter {
  for (const [key, type] of [
    ['categories', 'categories'],
    ['roles', 'roles'],
    ['skills', 'skills'],
    ['seniority', 'seniority'],
    ['employment', 'employment'],
  ] as const) {
    for (const id of filter[key] ?? [])
      if (!taxonomy[type].some((t) => t.id === id))
        throw new Error(`Unknown ${type} identifier: ${id}`);
  }
  if (filter.match && !['all', 'any'].includes(filter.match))
    throw new Error('Unknown match mode.');
  return filter;
}
export function matchesFilter(
  result: ClassificationResult,
  filter: JobFilter,
): boolean {
  const has = (type: TaxonomyType, id: string) =>
    result.classifications.some((c) => c.type === type && c.taxonomyId === id);
  for (const [key, type] of [
    ['categories', 'categories'],
    ['roles', 'roles'],
    ['seniority', 'seniority'],
    ['employment', 'employment'],
  ] as const) {
    if (filter[key]?.length && !filter[key]!.some((id) => has(type, id)))
      return false;
  }
  if (
    filter.skills?.length &&
    !(filter.match === 'all'
      ? filter.skills.every((id) => has('skills', id))
      : filter.skills.some((id) => has('skills', id)))
  )
    return false;
  if (filter.remote && !has('arrangements', 'remote')) return false;
  return true;
}
export function hasFilter(filter?: JobFilter): boolean {
  return Boolean(
    filter &&
    (filter.remote ||
      filter.categories?.length ||
      filter.roles?.length ||
      filter.skills?.length ||
      filter.seniority?.length ||
      filter.employment?.length),
  );
}
