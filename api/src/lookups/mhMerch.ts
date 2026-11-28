import { parse, type HTMLElement } from 'node-html-parser';
import type { LookupSource } from './LookupSource.js';
import type { ParsedEntry } from './ParsedEntry.js';
import { fetchText } from './politeFetch.js';

const SITE_URL = 'https://mh-merch.com';
const SEED_URLS = [`${SITE_URL}/dolls/all/`, `${SITE_URL}/dolls/name/`, `${SITE_URL}/sitemap.xml`, `${SITE_URL}/sitemap.xml?details`];
const DETAIL_PATH = /\/dolls\/details\/([a-z0-9-]+)\//gi;
const LISTING_PATH = /\/dolls\/(name|brand)\/([^/"'<>\s?#]+)\//gi;
const MAX_LISTING_PAGES = 1000;
const PAUSE_MS = 250;
const LABELS = ['Name', 'Brand', 'Series', 'Set', 'Year'] as const;

type Label = (typeof LABELS)[number];

function detailUrl(code: string): string {
  return `${SITE_URL}/dolls/details/${code}/`;
}

async function readListing(url: string): Promise<{ codes: string[]; listings: string[] }> {
  const text = await fetchText(url).catch((err: unknown) => {
    console.error('mh-merch list failed', url, err);
    return '';
  });
  return {
    codes: [...text.matchAll(DETAIL_PATH)].map((m) => m[1]!.toLowerCase()),
    listings: [...text.matchAll(LISTING_PATH)].map((m) => `${SITE_URL}/dolls/${m[1]!.toLowerCase()}/${m[2]}/`),
  };
}

// Releases are linked from each character's and brand's page, not from /dolls/all/.
async function crawlCodes(): Promise<Set<string>> {
  const codes = new Set<string>();
  const seen = new Set<string>(SEED_URLS);
  const queue = [...SEED_URLS];
  let fetched = 0;
  while (queue.length > 0 && fetched < MAX_LISTING_PAGES) {
    const url = queue.shift()!;
    if (fetched > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    fetched++;
    const { codes: found, listings } = await readListing(url);
    found.forEach((code) => codes.add(code));
    for (const listing of listings) {
      if (seen.has(listing)) continue;
      seen.add(listing);
      queue.push(listing);
    }
  }
  console.log('mh-merch crawl', { listingPages: fetched, releases: codes.size });
  return codes;
}

function linkText(root: HTMLElement, path: string): string {
  return root.querySelector(`a[href*="/dolls/${path}/"]`)?.text.trim() ?? '';
}

function labelledValues(root: HTMLElement): Partial<Record<Label, string>> {
  const lines = (root.querySelector('body') ?? root).structuredText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const values: Partial<Record<Label, string>> = {};
  lines.forEach((line, i) => {
    const match = /^(Name|Brand|Series|Set|Year)\s*:?\s*(.*)$/.exec(line);
    if (match === null || values[match[1] as Label] !== undefined) return;
    const value = match[2] !== '' ? match[2]! : (lines[i + 1] ?? '');
    if (!LABELS.includes(value as Label)) values[match[1] as Label] = value;
  });
  return values;
}

function imageOf(root: HTMLElement): string | null {
  const og = root.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? '';
  if (og.startsWith('https://') && !og.includes('Image-missing')) return og;
  const link = root
    .querySelectorAll('a[href]')
    .map((a) => a.getAttribute('href') ?? '')
    .find((href) => /^https:\/\/[^/]*(bp\.blogspot|googleusercontent)\.com\/.+\.(jpe?g|png|webp)$/i.test(href));
  return link ?? null;
}

function nameOf(character: string, series: string, set: string): string {
  const release = [series, set].filter((part) => part !== '').join(': ');
  return release === '' ? character : `${character} - ${release}`;
}

export function parseDetailPage(code: string, html: string): ParsedEntry | null {
  const root = parse(html);
  const labelled = labelledValues(root);
  const title = (root.querySelector('meta[property="og:title"]')?.getAttribute('content') ?? '').replace(/\s*\|\s*MH Merch$/, '');
  const character = labelled.Name || linkText(root, 'name') || title;
  if (character === '') return null;
  const series = labelled.Series || linkText(root, 'series');
  const set = labelled.Set || linkText(root, 'set');
  const fields: Record<string, string> = {
    character,
    generation: labelled.Brand || linkText(root, 'brand'),
    series,
    set,
    year: /\b(19|20)\d{2}\b/.exec(labelled.Year ?? '')?.[0] ?? '',
    modelCode: code.toUpperCase(),
  };
  return {
    sourceId: code,
    name: nameOf(character, series, set),
    url: detailUrl(code),
    imageUrl: imageOf(root),
    fields: Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== '')),
  };
}

export const mhMerchSource: LookupSource = {
  async listPages() {
    const codes = await crawlCodes();
    if (codes.size === 0) throw new Error('mh-merch listed no dolls');
    return [...codes].map(detailUrl);
  },

  async parsePage(page) {
    const code = /\/dolls\/details\/([a-z0-9-]+)\//i.exec(page)?.[1];
    if (code === undefined) return [];
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    const entry = parseDetailPage(code.toLowerCase(), await fetchText(page));
    return entry === null ? [] : [entry];
  },
};
