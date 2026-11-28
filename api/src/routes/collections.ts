import { CreateCollectionSchema, UpdateCollectionSchema, type Collection, type CollectionView } from '@cc/shared';
import type { Context, Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import type { AuthedUser } from '../AuthedUser.js';
import {
  VersionConflictError,
  createCollection,
  deleteCollection,
  getCollection,
  listCollectionIds,
  listCollections,
  updateCollection,
} from '../db/collections.js';
import { listItems } from '../db/items.js';
import { listValuePoints } from '../db/values.js';
import { getSettings } from '../db/settings.js';
import { ApiError } from '../errors.js';

const MAX_COLLECTIONS = 100;

async function viewable(c: Context<AuthedEnv>): Promise<{ collection: Collection; isOwner: boolean }> {
  const viewer = (c.get('user') as AuthedUser | undefined)?.sub ?? null;
  const collection = await getCollection(c.req.param('id') ?? '');
  const isOwner = collection !== null && collection.ownerId === viewer;
  if (collection === null || (!isOwner && collection.visibility !== 'public')) {
    throw new ApiError(404, 'not_found', 'Not found');
  }
  return { collection, isOwner };
}

export function registerCollectionRoutes(
  app: Hono<AuthedEnv>,
  requireAuth: MiddlewareHandler,
  optionalAuth: MiddlewareHandler,
): void {
  app.get('/collections', requireAuth, async (c) => c.json({ collections: await listCollections(c.get('user').sub) }));

  app.post('/collections', requireAuth, async (c) => {
    const { sub } = c.get('user');
    const input = CreateCollectionSchema.parse(await c.req.json());
    if ((await listCollectionIds(sub)).length >= MAX_COLLECTIONS) {
      throw new ApiError(429, 'limit_reached', `You can have up to ${MAX_COLLECTIONS} collections.`);
    }
    return c.json({ collection: await createCollection(sub, input) }, 201);
  });

  app.get('/collections/:id', optionalAuth, async (c) => {
    const { collection, isOwner } = await viewable(c);
    const [items, ownerSettings] = await Promise.all([listItems(collection.id), getSettings(collection.ownerId)]);
    const view: CollectionView = {
      collection: isOwner ? collection : { ...collection, ownerId: '' },
      items: !isOwner && !collection.showValue ? items.map((i) => ({ ...i, value: null })) : items,
      isOwner,
      currency: ownerSettings.currency,
      ownerName: ownerSettings.displayName,
    };
    return c.json(view);
  });

  app.get('/collections/:id/value-history', optionalAuth, async (c) => {
    const { collection, isOwner } = await viewable(c);
    if (!isOwner && !collection.showValue) return c.json({ points: [] });
    return c.json({ points: await listValuePoints(collection.id) });
  });

  app.patch('/collections/:id', requireAuth, async (c) => {
    const { version, ...changes } = UpdateCollectionSchema.parse(await c.req.json());
    try {
      const collection = await updateCollection(c.req.param('id'), c.get('user').sub, changes, version);
      if (collection === null) throw new ApiError(404, 'not_found', 'Not found');
      return c.json({ collection });
    } catch (err) {
      if (err instanceof VersionConflictError) throw new ApiError(409, 'version_conflict', err.message);
      throw err;
    }
  });

  app.delete('/collections/:id', requireAuth, async (c) => {
    if (!(await deleteCollection(c.req.param('id'), c.get('user').sub))) {
      throw new ApiError(404, 'not_found', 'Not found');
    }
    return c.body(null, 204);
  });
}
