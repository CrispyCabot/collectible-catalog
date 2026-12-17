import { z } from 'zod';
import { CustomFieldSchema } from './fields.js';
import { IdSchema } from './ids.js';
import { ThemeSchema } from './theme/theme.js';

/** `unlisted` opens for anyone with the link, like `public`, but is left off the browse page. */
export const VisibilitySchema = z.enum(['private', 'unlisted', 'public']);
export type Visibility = z.infer<typeof VisibilitySchema>;

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  private: 'Private',
  unlisted: 'Shared by link',
  public: 'Public',
};

export const SORTS = ['name', 'newest', 'value', 'status', 'rank'] as const;
export const SortSchema = z.enum(SORTS);
export type ItemSort = z.infer<typeof SortSchema>;

const Name = z.string().trim().min(1).max(120);
const Description = z.string().max(2000);

export const CollectionSettingsSchema = z.object({
  name: Name,
  description: Description,
  visibility: VisibilitySchema,
  showValue: z.boolean(),
  fields: z.array(CustomFieldSchema).max(40),
  theme: ThemeSchema.nullable(),
  coverItemId: IdSchema.nullable(),
});
export type CollectionSettings = z.infer<typeof CollectionSettingsSchema>;

export const CreateCollectionSchema = z.object({
  name: Name,
  description: Description.default(''),
  visibility: VisibilitySchema.default('private'),
});
export type CreateCollection = z.infer<typeof CreateCollectionSchema>;
export type CreateCollectionInput = z.input<typeof CreateCollectionSchema>;

export const UpdateCollectionSchema = CollectionSettingsSchema.partial().extend({
  version: z.number().int().nonnegative(),
});
export type UpdateCollection = z.infer<typeof UpdateCollectionSchema>;

export const CollectionSchema = CollectionSettingsSchema.extend({
  id: IdSchema,
  ownerId: z.string(),
  version: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Collection = z.infer<typeof CollectionSchema>;

export const CollectionSummarySchema = z.object({
  id: IdSchema,
  name: z.string(),
  description: z.string(),
  visibility: VisibilitySchema,
  updatedAt: z.string(),
  itemCount: z.number().int().nonnegative(),
  ownedCount: z.number().int().nonnegative(),
  coverImageKey: z.string().nullable(),
  theme: ThemeSchema.nullable(),
});
export type CollectionSummary = z.infer<typeof CollectionSummarySchema>;
