import { CreateCollectionSchema, ThemeSchema, UpdateCollectionSchema, type Collection, type CollectionView, type Theme } from '@cc/shared';
import type { Context, Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import type { AuthedUser } from '../AuthedUser.js';
import {
  VersionConflictError,
  createCollection,
  deleteCollection,
  getCollection,
  getOwnedCollection,
  listCollectionIds,
  listCollections,
  updateCollection,
} from '../db/collections.js';
import { listImageKeys, listItems } from '../db/items.js';
import { listValuePoints } from '../db/values.js';
import { getSettings } from '../db/settings.js';
import { getWishlistOrder } from '../db/wishlist.js';
import { ApiError } from '../errors.js';
import { releaseImages } from '../images/ownership.js';
import { accountFor } from '../limits/accountFor.js';
import { limitReached } from '../limits/limitReached.js';

async function viewable(c: Context<AuthedEnv>): Promise<{ collection: Collection; isOwner: boolean }> {
  const viewer = (c.get('user') as AuthedUser | undefined)?.sub ?? null;
  const collection = await getCollection(c.req.param('id') ?? '');
  const isOwner = collection !== null && collection.ownerId === viewer;
  if (collection === null || (!isOwner && collection.visibility === 'private')) {
    throw new ApiError(404, 'not_found', 'Not found');
  }
  return { collection, isOwner };
}

/** Free accounts may keep, and save unchanged, a collection theme set before it needed Pro. */
function sameTheme(a: Theme | null, b: Theme): boolean {
  return a !== null && JSON.stringify(ThemeSchema.parse(a)) === JSON.stringify(ThemeSchema.parse(b));
}

export function registerCollectionRoutes(
  app: Hono<AuthedEnv>,
  requireAuth: MiddlewareHandler,
  optionalAuth: MiddlewareHandler,
): void {
  app.get('/collections', requireAuth, async (c) => c.json({ collections: await listCollections(c.get('user').sub) }));

  app.post('/collections', requireAuth, async (c) => {
    const user = c.get('user');
    const { sub } = user;
    const input = CreateCollectionSchema.parse(await c.req.json());
    const account = await accountFor(user);
    if ((await listCollectionIds(sub)).length >= account.limits.collections) {
      throw limitReached(account, account.limits.collections, 'collections', 'Delete a collection to add another.');
    }
    return c.json({ collection: await createCollection(sub, input) }, 201);
  });

  app.get('/collections/:id', optionalAuth, async (c) => {
    const { collection, isOwner } = await viewable(c);
    const [items, ownerSettings, wishlistOrder] = await Promise.all([
      listItems(collection.id),
      getSettings(collection.ownerId),
      getWishlistOrder(collection.id),
    ]);
    const view: CollectionView = {
      collection: isOwner ? collection : { ...collection, ownerId: '' },
      items: !isOwner && !collection.showValue ? items.map((i) => ({ ...i, value: null })) : items,
      isOwner,
      currency: ownerSettings.currency,
      ownerName: ownerSettings.displayName,
      wishlistOrder,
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
    if (changes.theme !== undefined && changes.theme !== null) {
      const existing = await getOwnedCollection(c.req.param('id'), c.get('user').sub);
      if (existing === null) throw new ApiError(404, 'not_found', 'Not found');
      const account = await accountFor(c.get('user'));
      if (!account.features.collectionThemes && !sameTheme(existing.theme, changes.theme)) {
        throw new ApiError(403, 'pro_required', 'A theme of its own for a collection is part of Pro. Your account theme works on every plan.');
      }
    }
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
    const { sub } = c.get('user');
    const id = c.req.param('id');
    const imageKeys = [...(await listImageKeys(id))];
    if (!(await deleteCollection(id, sub))) throw new ApiError(404, 'not_found', 'Not found');
    await releaseImages(sub, id, imageKeys);
    return c.body(null, 204);
  });
}
