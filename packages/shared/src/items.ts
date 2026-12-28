import { z } from 'zod';
import { MoneySchema } from './currency.js';
import { FieldValuesSchema } from './fields.js';
import { IdSchema } from './ids.js';
import { LookupIdSchema } from './lookups.js';
import { StatusSchema } from './status.js';

export const ItemSourceSchema = z.object({
  lookupId: z.string(),
  sourceId: z.string(),
  url: z.string().url().nullable(),
});
export type ItemSource = z.infer<typeof ItemSourceSchema>;

/** Pro's photos per item; the schema's ceiling for every plan. */
export const MAX_PHOTOS_PER_ITEM = 10;

export const ItemInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  imageKey: z.string().max(300).nullable().default(null),
  /** Photos after the main one; the plan's photosPerItem caps the total. */
  moreImageKeys: z.array(z.string().max(300)).max(MAX_PHOTOS_PER_ITEM - 1).default([]),
  value: MoneySchema.nullable().default(null),
  status: StatusSchema.default('owned'),
  quantity: z.number().int().min(0).max(9999).default(1),
  fields: FieldValuesSchema.default({}),
  notes: z.string().max(4000).default(''),
});
export type ItemInput = z.input<typeof ItemInputSchema>;
export type ParsedItemInput = z.infer<typeof ItemInputSchema>;

export const ItemSchema = ItemInputSchema.extend({
  id: IdSchema,
  source: ItemSourceSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Item = z.infer<typeof ItemSchema>;

export const BulkItemsSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('setStatus'), itemIds: z.array(IdSchema).min(1).max(2000), status: StatusSchema }),
  z.object({ action: z.literal('delete'), itemIds: z.array(IdSchema).min(1).max(2000) }),
]);
export type BulkItems = z.infer<typeof BulkItemsSchema>;

export const IMPORT_HISTORY_MAX = 500;

/** Restoring a backup keeps a lookup item's source (its credit and dedupe), when it was added and its value history. */
export const ImportItemSchema = ItemInputSchema.extend({
  source: z.object({ lookupId: LookupIdSchema, sourceId: z.string().min(1).max(200), url: z.url().nullable() }).nullable().default(null),
  createdAt: z.iso.datetime().nullable().default(null),
  history: z.array(z.object({ at: z.iso.datetime(), value: MoneySchema.nullable() })).max(IMPORT_HISTORY_MAX).default([]),
});

export const ImportItemsSchema = z.object({ items: z.array(ImportItemSchema).min(1).max(1000) });
export type ImportItem = z.input<typeof ImportItemSchema>;

export function itemImageKeys(item: Pick<ParsedItemInput, 'imageKey' | 'moreImageKeys'>): string[] {
  return item.imageKey === null ? item.moreImageKeys : [item.imageKey, ...item.moreImageKeys];
}

export function spareCount(item: Pick<Item, 'status' | 'quantity'>): number {
  return item.status === 'owned' ? Math.max(item.quantity - 1, 0) : 0;
}

export const UPLOAD_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

export const UploadRequestSchema = z.object({ contentType: z.enum(UPLOAD_CONTENT_TYPES) });

export const FinishUploadSchema = z.object({ uploadId: z.uuid() });

export const DirectImageSchema = z.union([
  z.object({ url: z.url({ protocol: /^https$/ }) }),
  z.object({ data: z.base64().min(1) }),
]);
