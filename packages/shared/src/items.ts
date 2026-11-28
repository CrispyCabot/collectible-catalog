import { z } from 'zod';
import { MoneySchema } from './currency.js';
import { FieldValuesSchema } from './fields.js';
import { IdSchema } from './ids.js';
import { StatusSchema } from './status.js';

export const ItemSourceSchema = z.object({
  lookupId: z.string(),
  sourceId: z.string(),
  url: z.string().url().nullable(),
});
export type ItemSource = z.infer<typeof ItemSourceSchema>;

export const ItemInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  imageKey: z.string().max(300).nullable().default(null),
  value: MoneySchema.nullable().default(null),
  status: StatusSchema.default('owned'),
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

export const UploadRequestSchema = z.object({
  contentType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
});
