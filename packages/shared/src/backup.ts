import { z } from 'zod';
import { CollectionSettingsSchema } from './collections.js';
import { ItemSchema } from './items.js';
import { AccountSettingsSchema } from './settings.js';
import { ValuePointSchema } from './values.js';

export const BACKUP_FORMAT = 'collectible-catalog-backup';
export const BACKUP_VERSION = 1;

/** Also reads files from Download my data made before backups had a format line. */
export const BackupSchema = z.object({
  format: z.literal(BACKUP_FORMAT).optional(),
  version: z.literal(BACKUP_VERSION).optional(),
  exportedAt: z.string(),
  settings: AccountSettingsSchema.optional(),
  collections: z.array(
    z.object({
      collection: CollectionSettingsSchema,
      items: z.array(ItemSchema),
      wishlistOrder: z.array(z.string()),
      valueHistory: z.array(ValuePointSchema),
    }),
  ),
  /** Photos kept only on a device, as data URLs, by their photo key. */
  photos: z.record(z.string(), z.string().startsWith('data:image/')).default({}),
});
export type Backup = z.infer<typeof BackupSchema>;
export type BackupCollection = Backup['collections'][number];

/** Null when the text is not a backup. */
export function parseBackup(text: string): Backup | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = BackupSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
