import type { PublicCollectionSummary } from '@cc/shared';
import type { Hono } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { browsePublic, summarize } from '../db/collections.js';
import { getSettings } from '../db/settings.js';

export function registerPublicRoutes(app: Hono<AuthedEnv>): void {
  app.get('/public/collections', async (c) => {
    const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 24) || 24, 1), 60);
    const { collections, cursor } = await browsePublic(limit, c.req.query('cursor') ?? null);
    const results: PublicCollectionSummary[] = await Promise.all(
      collections.map(async (collection) => ({
        ...(await summarize(collection)),
        ownerName: (await getSettings(collection.ownerId)).displayName,
      })),
    );
    return c.json({ collections: results, cursor });
  });
}
