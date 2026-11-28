import { load, type CheerioAPI } from 'cheerio';

export function parseHtml(html: string): CheerioAPI {
  return load(html, { xmlMode: false });
}
export function elementText(html: CheerioAPI, selector: string): string | null {
  const value = html(selector)
    .first()
    .text()
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .trim();
  return value || null;
}
export function attribute(
  html: CheerioAPI,
  selector: string,
  name: string,
): string | null {
  return html(selector).first().attr(name) ?? null;
}
export function resolveUrl(base: string, relative: string): string {
  return new URL(relative, base).toString();
}
