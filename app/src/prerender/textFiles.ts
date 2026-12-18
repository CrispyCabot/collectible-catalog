import { HELP_ARTICLES } from '../help/articles.js';
import type { PrerenderedPage } from './PrerenderedPage.js';
import { AI_CRAWLERS, SITE_DESCRIPTION, SITE_NAME } from './site.js';

/** Dev is never indexed, so its robots.txt shuts every crawler out. */
export function robotsTxt(siteUrl: string, indexed: boolean): string {
  if (!indexed) return 'User-agent: *\nDisallow: /\n';
  const named = AI_CRAWLERS.map((agent) => `User-agent: ${agent}\nAllow: /\n`).join('\n');
  return `${named}\nUser-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

export function sitemapXml(siteUrl: string, pages: PrerenderedPage[]): string {
  const urls = pages.map((page) => `  <url><loc>${siteUrl}${page.path}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function llmsTxt(siteUrl: string): string {
  const help = HELP_ARTICLES.map((article) => `- [${article.title}](${siteUrl}/help/${article.slug}): ${article.summary}`).join('\n');
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

${SITE_NAME} works for any kind of collectible: dolls, trading cards, figures, bobbleheads, records, guitars and more. Each item can have photos, a quantity, a value, notes, a status (Owned, Wish list or Not searching for) and fields the collector defines. It runs on the web at ${siteUrl}, as an Android app, and as a connector for AI assistants such as Claude and ChatGPT.

The free plan covers one collection of up to 5,000 items with every feature except per-collection themes. Pro costs $4 a month or $36 a year and adds up to 100 collections, 1,000 uploaded photos and up to 10 photos per item. Nothing is deleted if a subscription ends.

## Pages

- [Home](${siteUrl}/): what the app does
- [Pricing](${siteUrl}/pricing): Free and Pro compared
- [Help](${siteUrl}/help): answers to common questions
- [Browse](${siteUrl}/browse): public collections shared by collectors

## Help

${help}
`;
}
