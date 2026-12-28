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

const MCP_TOOLS = [
  'list_collections',
  'get_collection',
  'list_items',
  'add_item',
  'update_item',
  'set_item_photo',
  'set_items_status',
  'rank_wishlist',
  'delete_item',
  'get_value_history',
  'create_collection',
  'get_plan_usage',
  'list_lookups',
  'fill_from_lookup',
];

/** Draft MCP server card (modelcontextprotocol SEP-1649), so assistants that look for one find the connector. */
export function mcpServerCard(siteUrl: string, apiUrl: string): string {
  const card = {
    name: 'dev.chrisbridewell/collectible-catalog',
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    version: '1.0.0',
    websiteUrl: siteUrl,
    remotes: [{ type: 'streamable-http', url: `${apiUrl}/mcp` }],
    authentication: { required: true, schemes: ['oauth2'], protectedResourceMetadata: `${apiUrl}/.well-known/oauth-protected-resource` },
    tools: MCP_TOOLS,
  };
  return `${JSON.stringify(card, null, 2)}
`;
}

export function llmsTxt(siteUrl: string, apiUrl: string): string {
  const help = HELP_ARTICLES.map((article) => `- [${article.title}](${siteUrl}/help/${article.slug}): ${article.summary}`).join('\n');
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

${SITE_NAME} works for any kind of collectible: dolls, trading cards, figures, bobbleheads, records, guitars and more. Each item can have photos, a quantity, a value, notes, a status (Owned, Wish list or Not searching for) and fields the collector defines. It runs on the web at ${siteUrl}, as an Android app, and as a connector for AI assistants such as Claude and ChatGPT.

No account is needed to start: without one, a collection is kept on the device (browser storage on the web, app storage on Android), held to the free plan's limits, and can be downloaded as a backup file and restored. Making a free account moves it into the account, where it can be shared and reached from other devices and AI assistants.

The free plan covers one collection of up to 5,000 items with every feature except per-collection themes. Pro costs $4 a month or $36 a year and adds up to 100 collections, 1,000 uploaded photos and up to 10 photos per item. Nothing is deleted if a subscription ends.

## Pages

- [Home](${siteUrl}/): what the app does
- [Pricing](${siteUrl}/pricing): Free and Pro compared
- [Help](${siteUrl}/help): answers to common questions
- [Browse](${siteUrl}/browse): public collections shared by collectors

## AI assistant connector (MCP)

- Server: ${apiUrl}/mcp (MCP over streamable HTTP)
- Sign-in: OAuth; the assistant signs in as the collector, so it needs a free account. Authorization server metadata is at ${apiUrl}/.well-known/oauth-authorization-server.
- Server card: ${siteUrl}/.well-known/mcp/server-card.json
- Tools: ${MCP_TOOLS.join(', ')}
- Collections kept on a device without an account are not reachable from an assistant until they are moved into an account.

## Help

${help}
`;
}
