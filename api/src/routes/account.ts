import type { AccountSummary } from '@cc/shared';
import type { Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { listCollectionIds } from '../db/collections.js';
import { countUploadsSince, listImages } from '../db/images.js';
import { accountFor } from '../limits/accountFor.js';

const HOUR_MS = 60 * 60 * 1000;

export function registerAccountRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.get('/account', requireAuth, async (c) => {
    const user = c.get('user');
    const [account, collections, images, uploads] = await Promise.all([
      accountFor(user),
      listCollectionIds(user.sub),
      listImages(user.sub),
      countUploadsSince(user.sub, new Date(Date.now() - HOUR_MS)),
    ]);
    const summary: AccountSummary = {
      ...account,
      usage: { collections: collections.length, images: images.length, uploadsThisHour: uploads },
    };
    return c.json(summary);
  });
}
