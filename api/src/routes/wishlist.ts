import { WishlistOrderSchema } from '@cc/shared';
import type { Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { getOwnedCollection, touchCollection } from '../db/collections.js';
import { listItems } from '../db/items.js';
import { putWishlistOrder } from '../db/wishlist.js';
import { ApiError } from '../errors.js';

export function registerWishlistRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.put('/collections/:id/wishlist', requireAuth, async (c) => {
    const collection = await getOwnedCollection(c.req.param('id'), c.get('user').sub);
    if (collection === null) throw new ApiError(404, 'not_found', 'Not found');
    const { itemIds } = WishlistOrderSchema.parse(await c.req.json());
    const wished = new Set((await listItems(collection.id)).filter((i) => i.status === 'wishlist').map((i) => i.id));
    const order = [...new Set(itemIds)].filter((id) => wished.has(id));
    await putWishlistOrder(collection.id, order);
    await touchCollection(collection.id);
    return c.json({ itemIds: order });
  });
}
