import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BulkItemsSchema, ImportItemsSchema, ItemInputSchema, UploadRequestSchema, cleanFieldValues, uploadImageKey, type Collection } from '@cc/shared';
import type { Context, Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { getOwnedCollection, touchCollection } from '../db/collections.js';
import { deleteItem, deleteItems, getItem, listItems, newItem, putItem, putItems, setStatuses } from '../db/items.js';
import { deleteValuePoints, recordValues, valueChanges } from '../db/values.js';
import { ApiError } from '../errors.js';

const MAX_ITEMS = 5000;
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' } as const;

let s3: S3Client | undefined;

async function ownedCollection(c: Context<AuthedEnv>): Promise<Collection> {
  const collection = await getOwnedCollection(c.req.param('id') ?? '', c.get('user').sub);
  if (collection === null) throw new ApiError(404, 'not_found', 'Not found');
  return collection;
}

export function registerItemRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.post('/collections/:id/items', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    const input = ItemInputSchema.parse(await c.req.json());
    if ((await listItems(collection.id)).length >= MAX_ITEMS) {
      throw new ApiError(429, 'limit_reached', `A collection can hold up to ${MAX_ITEMS} items.`);
    }
    const item = await putItem(collection.id, newItem({ ...input, fields: cleanFieldValues(collection.fields, input.fields) }, null));
    await recordValues(collection.id, valueChanges(null, item));
    await touchCollection(collection.id);
    return c.json({ item }, 201);
  });

  app.post('/collections/:id/items/import', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    const { items: inputs } = ImportItemsSchema.parse(await c.req.json());
    if ((await listItems(collection.id)).length + inputs.length > MAX_ITEMS) {
      throw new ApiError(429, 'limit_reached', `A collection can hold up to ${MAX_ITEMS} items.`);
    }
    const items = inputs.map((input) => newItem({ ...input, fields: cleanFieldValues(collection.fields, input.fields) }, null));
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
    const item = await putItem(collection.id, {
      ...existing,
      ...input,
      fields: cleanFieldValues(collection.fields, input.fields),
      updatedAt: new Date().toISOString(),
    });
    await recordValues(collection.id, valueChanges(existing, item));
    await touchCollection(collection.id);
    return c.json({ item });
  });

  app.delete('/collections/:id/items/:itemId', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    await deleteItem(collection.id, c.req.param('itemId'));
    await deleteValuePoints(collection.id, [c.req.param('itemId')]);
    await touchCollection(collection.id);
    return c.body(null, 204);
  });

  app.post('/collections/:id/items/bulk', requireAuth, async (c) => {
    const collection = await ownedCollection(c);
    const body = BulkItemsSchema.parse(await c.req.json());
    if (body.action === 'delete') {
      await deleteItems(collection.id, body.itemIds);
      await deleteValuePoints(collection.id, body.itemIds);
    } else await setStatuses(collection.id, body.itemIds, body.status);
    await touchCollection(collection.id);
    return c.json({ items: await listItems(collection.id) });
  });

  // Presigned so uploads go straight to S3 instead of through Lambda's 6 MB payload limit.
  app.post('/collections/:id/upload-url', requireAuth, async (c) => {
    await ownedCollection(c);
    const { contentType } = UploadRequestSchema.parse(await c.req.json());
    const bucket = process.env.IMAGES_BUCKET;
    if (bucket === undefined || bucket === '') throw new ApiError(500, 'internal_error', 'Internal server error');
    const imageKey = uploadImageKey(c.get('user').sub, crypto.randomUUID(), EXTENSIONS[contentType]);
    s3 ??= new S3Client({});
    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({ Bucket: bucket, Key: imageKey, ContentType: contentType }),
      { expiresIn: 300 },
    );
    return c.json({ uploadUrl, imageKey });
  });
}
