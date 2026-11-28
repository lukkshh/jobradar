import { describe, expect, it } from 'vitest';
import { SourceRegistry } from '../../src/scrapers/engine/registry';
import {
  cleanText,
  contentHash,
  normalizeJob,
  parseDateOnly,
  parseSalaryMinorUnits,
  parseTbilisiTimestamp,
  parseTimestamp,
} from '../../src/scrapers/normalization';
import {
  attribute,
  elementText,
  parseHtml,
  resolveUrl,
} from '../../src/scrapers/html';
import { fixtureSource } from '../fixtures/source';

describe('source registry', () => {
  it('registers, lists, selects, and rejects duplicates and unknown sources', () => {
    const registry = new SourceRegistry();
    const { adapter } = fixtureSource();
    registry.register(adapter);
    expect(registry.list()).toHaveLength(1);
    expect(registry.enabled()).toHaveLength(1);
    expect(registry.select(['fixture'])).toEqual([adapter]);
    expect(() => registry.register(adapter)).toThrow('Duplicate source');
    expect(() => registry.get('missing')).toThrow('Unknown source');
  });
  it('rejects unreviewed policy', () => {
    const registry = new SourceRegistry();
    const { adapter } = fixtureSource();
    expect(() =>
      registry.register({
        ...adapter,
        policy: { ...adapter.policy, robotsReviewed: false },
      }),
    ).toThrow();
  });
  it('rejects unverified native filters and unknown source category mappings', () => {
    const registry = new SourceRegistry();
    const { adapter } = fixtureSource();
    expect(() =>
      registry.register({ ...adapter, filtering: { verified: false as true } }),
    ).toThrow('Native filtering must be verified');
    expect(() =>
      registry.register({
        ...adapter,
        categoryMappings: { Unknown: ['imaginary'] },
      }),
    ).toThrow('Unknown mapped category');
  });
});
describe('normalization and HTML', () => {
  it('preserves Georgian text and normalizes whitespace', () => {
    expect(cleanText('  გამარჯობა\n  საქართველო  ')).toBe(
      'გამარჯობა საქართველო',
    );
    const job = normalizeJob({
      reference: {
        externalId: '1',
        url: 'https://jobs.example.test/1#section',
      },
      title: ' ინჟინერი ',
      companyName: ' კომპანია ',
    });
    expect(job.title).toBe('ინჟინერი');
    expect(job.sourceUrl).toBe('https://jobs.example.test/1');
    expect(job.location).toBeNull();
    expect(contentHash(job)).toBe(
      contentHash({ ...job, sourceUrl: 'https://jobs.example.test/other' }),
    );
    expect(contentHash(job)).not.toBe(
      contentHash({ ...job, title: 'უფროსი ინჟინერი' }),
    );
  });
  it('parses explicit dates and salary minor units without guessing', () => {
    expect(parseDateOnly('2026-11-28')).toBe('2026-11-28');
    expect(() => parseDateOnly('2026-02-30')).toThrow();
    expect(parseTbilisiTimestamp('2026-11-28 12:30')).toBe(
      '2026-11-28T08:30:00.000Z',
    );
    expect(() => parseTimestamp('28/11/2026')).toThrow();
    expect(() => parseTimestamp('2026-02-30T12:00:00+04:00')).toThrow();
    expect(parseSalaryMinorUnits('1200.50', 2)).toBe(120050);
    expect(parseSalaryMinorUnits('1200', 0)).toBe(1200);
    expect(() => parseSalaryMinorUnits('about 1200', 2)).toThrow();
  });
  it('extracts safe plain text and resolves relative URLs', () => {
    const html = parseHtml(
      '<a href="/job/1">  Hello <strong>world</strong> </a><script>alert(1)</script>',
    );
    expect(elementText(html, 'a')).toBe('Hello world');
    expect(attribute(html, 'a', 'href')).toBe('/job/1');
    expect(resolveUrl('https://jobs.example.test/', '/job/1')).toBe(
      'https://jobs.example.test/job/1',
    );
  });
});
