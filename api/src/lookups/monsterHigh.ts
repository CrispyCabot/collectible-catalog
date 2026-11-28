import { createHash } from 'node:crypto';
import { HTMLElement, parse } from 'node-html-parser';
import type { LookupSource } from './LookupSource.js';
import type { ParsedEntry } from './ParsedEntry.js';
import { allPageTitles, articleUrl, parsedHtml } from './mediawiki.js';

const WIKI_URL = 'https://monsterhigh.fandom.com';
const API_URL = `${WIKI_URL}/api.php`;
const MERCHANDISE_PAGE = /^(.+?)(?: \((G\d)\))?\/merchandise$/;
const IGNORED_SECTIONS = /^(gallery|notes|trivia|references|see also|merchandise|external links)$/i;

const LABELS: Record<string, string> = {
  series: 'line',
  line: 'line',
  release: 'release',
  'release date': 'release',
  'assortment number': 'assortmentNumber',
  'model number': 'modelNumber',
};

function headingOf(node: HTMLElement): { level: number; text: string } | null {
  const target = /^H[2-6]$/.test(node.tagName ?? '')
    ? node
    : node.classList?.contains('mw-heading')
      ? node.querySelector('h2, h3, h4, h5, h6')
      : null;
  if (target === null) return null;
  const headline = target.querySelector('.mw-headline') ?? target;
  return { level: Number(target.tagName.slice(1)), text: headline.text.replace(/\[edit\]/gi, '').trim() };
}

function imageUrlOf(node: HTMLElement): string | null {
  for (const img of node.querySelectorAll('img')) {
    const raw = img.getAttribute('data-src') ?? img.getAttribute('src') ?? '';
    if (!raw.includes('static.wikia.nocookie.net')) continue;
    const base = raw.split('/revision/')[0];
    if (base === undefined || /\.svg$/i.test(base)) continue;
    return `${base}/revision/latest/scale-to-width-down/800`;
  }
  return null;
}

function labelledValues(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const match = /^\s*([A-Za-z ]{3,24}):\s*(.+?)\s*$/.exec(line);
    if (match === null) continue;
    const key = LABELS[match[1]!.trim().toLowerCase()];
    if (key !== undefined && values[key] === undefined) values[key] = match[2]!;
  }
  return values;
}

function entryName(heading: string, character: string): string {
  const first = character.split(' ')[0] ?? character;
  return heading.toLowerCase().includes(first.toLowerCase()) ? heading : `${heading} ${character}`;
}

function sourceIdOf(title: string, path: string[]): string {
  return createHash('sha1').update(`${title}|${path.join('|')}`).digest('hex').slice(0, 20);
}

export function parseMerchandiseHtml(title: string, html: string): ParsedEntry[] {
  const match = MERCHANDISE_PAGE.exec(title);
  if (match === null) return [];
  const character = match[1]!;
  const generation = match[2] ?? '';

  const root = parse(html);
  const container = root.querySelector('.mw-parser-output') ?? root;
  const entries: ParsedEntry[] = [];
  const path: { level: number; text: string }[] = [];
  let section: HTMLElement[] = [];

  const flush = () => {
    const current = path.at(-1);
    if (current === undefined || IGNORED_SECTIONS.test(current.text)) return;
    const text = section.map((n) => n.structuredText).join('\n');
    const values = labelledValues(text);
    if (values.modelNumber === undefined && values.line === undefined && values.release === undefined) return;
    const imageUrl = section.map(imageUrlOf).find((u) => u !== null) ?? null;
    const headings = path.map((p) => p.text);
    const year = /\b(19|20)\d{2}\b/.exec(values.release ?? '')?.[0] ?? /\b(19|20)\d{2}\b/.exec(headings.join(' '))?.[0];
    entries.push({
      sourceId: sourceIdOf(title, headings),
      name: entryName(current.text, character),
      url: articleUrl(WIKI_URL, title, current.text),
      imageUrl,
      fields: {
        character,
        ...(generation === '' ? {} : { generation }),
        line: values.line ?? current.text,
        ...(year === undefined ? {} : { year }),
        ...(values.release === undefined ? {} : { release: values.release }),
        ...(values.modelNumber === undefined ? {} : { modelNumber: values.modelNumber }),
      },
    });
  };

  for (const node of container.childNodes) {
    if (!(node instanceof HTMLElement)) continue;
    const heading = headingOf(node);
    if (heading === null) {
      section.push(node);
      continue;
    }
    flush();
    section = [];
    while ((path.at(-1)?.level ?? 0) >= heading.level) path.pop();
    path.push(heading);
  }
  flush();
  return entries;
}

export const monsterHighSource: LookupSource = {
  async listPages() {
    return (await allPageTitles(API_URL)).filter((t) => MERCHANDISE_PAGE.test(t));
  },
  async parsePage(title) {
    return parseMerchandiseHtml(title, await parsedHtml(API_URL, title));
  },
};
