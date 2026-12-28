import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { softwareApplicationJsonLd } from './jsonLd.js';
import { PAGES } from './pages.js';
import type { PrerenderedPage } from './PrerenderedPage.js';
import type { SiteFile } from './SiteFile.js';
import { llmsTxt, mcpServerCard, robotsTxt, sitemapXml } from './textFiles.js';

const TITLE_TAG = '<title>Collectible Catalog</title>';
const ROOT_TAG = '<div id="root"></div>';

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function pageHtml(shell: string, page: PrerenderedPage, siteUrl: string): string {
  const url = `${siteUrl}${page.path}`;
  const head = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    ...(page.describesApp
      ? [`<script type="application/ld+json">${JSON.stringify(softwareApplicationJsonLd(siteUrl)).replaceAll('<', '\\u003c')}</script>`]
      : []),
  ].join('\n    ');
  const body = renderToString(<StaticRouter location={page.path}>{page.content}</StaticRouter>);
  return shell.replace(TITLE_TAG, head).replace(ROOT_TAG, `<div id="root">${body}</div>`);
}

/** The shell keeps serving every route that has no page of its own, as app.html. */
export function buildSite(shell: string, siteUrl: string, apiUrl: string, indexed: boolean): SiteFile[] {
  if (!shell.includes(TITLE_TAG) || !shell.includes(ROOT_TAG)) throw new Error('index.html no longer has the title and root tags');
  return [
    { path: 'app.html', contents: shell },
    ...PAGES.map((page) => ({
      path: page.path === '/' ? 'index.html' : `${page.path.slice(1)}/index.html`,
      contents: pageHtml(shell, page, siteUrl),
    })),
    { path: 'robots.txt', contents: robotsTxt(siteUrl, indexed) },
    { path: 'sitemap.xml', contents: sitemapXml(siteUrl, PAGES) },
    { path: 'llms.txt', contents: llmsTxt(siteUrl, apiUrl) },
    { path: '.well-known/mcp/server-card.json', contents: mcpServerCard(siteUrl, apiUrl) },
  ];
}
