import { BACKUP_FORMAT, BACKUP_VERSION, itemImageKeys, type Backup } from '@cc/shared';
import { localSnapshot } from '../local/deviceCatalog.js';
import { isLocalPhotoKey, localPhotoBlob } from '../local/localPhotos.js';

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Everything kept on this device, photos included, as one backup. */
export async function deviceBackup(): Promise<Backup> {
  const { settings, collections } = localSnapshot();
  const photos: Record<string, string> = {};
  for (const key of new Set(collections.flatMap((c) => c.items.flatMap(itemImageKeys)).filter(isLocalPhotoKey))) {
    const blob = localPhotoBlob(key);
    if (blob !== null) photos[key] = await dataUrl(blob);
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    collections: collections.map(({ collection, items, wishlistOrder, valueHistory }) => ({
      collection: {
        name: collection.name,
        description: collection.description,
        visibility: collection.visibility,
        showValue: collection.showValue,
        fields: collection.fields,
        theme: collection.theme,
        coverItemId: collection.coverItemId,
      },
      items,
      wishlistOrder,
      valueHistory,
    })),
    photos,
  };
}
