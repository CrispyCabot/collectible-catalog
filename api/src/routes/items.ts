import { BulkItemsSchema, ImportItemsSchema, ItemInputSchema, cleanFieldValues, type Collection } from '@cc/shared';
import type { Context, Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { getOwnedCollection, touchCollection } from '../db/collections.js';
import { deleteItem, deleteItems, getItem, listItems, newItem, putItem, putItems, setStatuses } from '../db/items.js';
import { deleteValuePoints, recordValues, valueChanges } from '../db/values.js';
import { dropFromWishlistOrder } from '../db/wishlist.js';
import { ApiError } from '../errors.js';
import { claimImage, claimImportImages, releaseImages } from '../images/ownership.js';
import { accountFor } from '../limits/accountFor.js';
import { limitReached } from '../limits/limitReached.js';

async function ownedCollection(c: Context<AuthedEnv>): Promise<Collection> {
  const collection = await getOwnedCollection(c.req.param('id') ?? '', c.get('user').sub);
  if (collection === null) throw new ApiError(404, 'not_found', 'Not found');
  return collection;
}

export function registerItemRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.post('/collections/:id/items', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    const { sub } = c.get('user');
    const input = ItemInputSchema.parse(await c.req.json());
    const account = await accountFor(c.get('user'));
    const allowed = account.limits.itemsPerCollection;
    if ((await listItems(collection.id)).length >= allowed) {
      throw limitReached(account, allowed, 'items per collection', 'Delete an item to add another.');
    }
    await claimImage(sub, collection.id, input.imageKey, null);
    const item = await putItem(collection.id, newItem({ ...input, fields: cleanFieldValues(collection.fields, input.fields) }, null));
    await recordValues(collection.id, valueChanges(null, item));
    await touchCollection(collection.id);
    return c.json({ item }, 201);
  });

  app.post('/collections/:id/items/import', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    const { items: inputs } = ImportItemsSchema.parse(await c.req.json());
    const account = await accountFor(c.get('user'));
    const allowed = account.limits.itemsPerCollection;
    if ((await listItems(collection.id)).length + inputs.length > allowed) {
      throw limitReached(account, allowed, 'items per collection', 'Import fewer rows or delete some items first.');
    }
    const rejected = await claimImportImages(c.get('user').sub, collection.id, inputs.map((i) => i.imageKey));
    const items = inputs.map((input) =>
      newItem(
        {
          ...input,
          imageKey: input.imageKey !== null && rejected.has(input.imageKey) ? null : input.imageKey,
          fields: cleanFieldValues(collection.fields, input.fields),
        },
        null,
      ),
    );
    await putItems(collection.id, items);
    await recordValues(collection.id, items.flatMap((item) => valueChanges(null, item)));
    await touchCollection(collection.id);
    return c.json({ imported: items.length }, 201);
  });

  app.put('/collections/:id/items/:itemId', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    const existing = await getItem(collection.id, c.req.param('itemId'));
    if (existing === null) throw new ApiError(404, 'not_found', 'Not found');
    const input = ItemInputSchema.parse(await c.req.json());
    const { sub } = c.get('user');
    await claimImage(sub, collection.id, input.imageKey, existing.imageKey);
    const item = await putItem(collection.id, {
      ...existing,
      ...input,
      fields: cleanFieldValues(collection.fields, input.fields),
      updatedAt: new Date().toISOString(),
    });
    await recordValues(collection.id, valueChanges(existing, item));
    if (existing.status === 'wishlist' && item.status !== 'wishlist') await dropFromWishlistOrder(collection.id, [item.id]);
    await touchCollection(collection.id);
    if (existing.imageKey !== item.imageKey) await releaseImages(sub, collection.id, [existing.imageKey]);
    return c.json({ item });
  });

  app.delete('/collections/:id/items/:itemId', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    const existing = await getItem(collection.id, c.req.param('itemId'));
    await deleteItem(collection.id, c.req.param('itemId'));
    await deleteValuePoints(collection.id, [c.req.param('itemId')]);
    await dropFromWishlistOrder(collection.id, [c.req.param('itemId')]);
    await touchCollection(collection.id);
    await releaseImages(c.get('user').sub, collection.id, [existing?.imageKey ?? null]);
    return c.body(null, 204);
  });

  app.post('/collections/:id/items/bulk', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    const body = BulkItemsSchema.parse(await c.req.json());
    if (body.action === 'delete') {
      const doomed = new Set(body.itemIds);
      const imageKeys = (await listItems(collection.id)).filter((i) => doomed.has(i.id)).map((i) => i.imageKey);
      await deleteItems(collection.id, body.itemIds);
      await deleteValuePoints(collection.id, body.itemIds);
      await releaseImages(c.get('user').sub, collection.id, imageKeys);
    } else await setStatuses(collection.id, body.itemIds, body.status);
    if (body.action === 'delete' || body.status !== 'wishlist') await dropFromWishlistOrder(collection.id, body.itemIds);
    await touchCollection(collection.id);
    return c.json({ items: await listItems(collection.id) });
  });
}
