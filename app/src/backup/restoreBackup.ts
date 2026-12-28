import { IMPORT_HISTORY_MAX, asLookupId, itemImageKeys, type Backup, type BackupCollection, type ImportItem } from '@cc/shared';
import { ApiError } from '../api/client.js';
import type { RestoreResult } from './RestoreResult.js';
import type { RestoreTarget } from './RestoreTarget.js';

const isLimit = (err: unknown) => err instanceof ApiError && err.code === 'limit_reached';

async function photoBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

/** Device photos are added again from the backup's copies; once the photo limit is reached the rest are left out. */
async function restorePhotos(
  target: RestoreTarget,
  collectionId: string,
  entry: BackupCollection,
  photos: Backup['photos'],
  result: RestoreResult,
): Promise<Map<string, string>> {
  const keys = new Map<string, string>();
  let full = false;
  for (const key of new Set(entry.items.flatMap(itemImageKeys))) {
    const data = photos[key];
    if (data === undefined) continue;
    if (full) {
      result.droppedPhotos += 1;
      continue;
    }
    try {
      keys.set(key, await target.addPhoto(collectionId, await photoBlob(data)));
    } catch (err) {
      if (!isLimit(err)) throw err;
      full = true;
      result.droppedPhotos += 1;
    }
  }
  return keys;
}

function importItem(entry: BackupCollection, item: BackupCollection['items'][number], keys: Map<string, string>, photos: Backup['photos']): ImportItem {
  const mapped = (key: string) => keys.get(key) ?? (photos[key] === undefined ? key : null);
  const imageKey = item.imageKey === null ? null : mapped(item.imageKey);
  const lookupId = item.source === null ? null : asLookupId(item.source.lookupId);
  return {
    name: item.name,
    imageKey,
    moreImageKeys: item.moreImageKeys.flatMap((key) => mapped(key) ?? []),
    value: item.value,
    status: item.status,
    quantity: item.quantity,
    fields: item.fields,
    notes: item.notes,
    source: item.source === null || lookupId === null ? null : { ...item.source, lookupId },
    createdAt: item.createdAt,
    history: entry.valueHistory
      .filter((point) => point.itemId === item.id)
      .sort((a, b) => a.at.localeCompare(b.at))
      .slice(-IMPORT_HISTORY_MAX)
      .map(({ at, value }) => ({ at, value })),
  };
}

/** Each collection in the backup becomes a new private collection, as far as the plan's collection limit allows. */
export async function restoreBackup(backup: Backup, target: RestoreTarget): Promise<RestoreResult> {
  const result: RestoreResult = { collections: 0, items: 0, skippedCollections: [], droppedPhotos: 0 };
  for (const [index, entry] of backup.collections.entries()) {
    if (index >= target.collectionsLeft) {
      result.skippedCollections.push(entry.collection.name);
      continue;
    }
    const { name, description, fields, showValue, theme } = entry.collection;
    const created = await target.createCollection({ name, description, visibility: 'private' });
    const updated = await target.updateCollection(created.id, {
      fields,
      showValue,
      ...(theme !== null && target.features.collectionThemes ? { theme } : {}),
      version: created.version,
    });
    const keys = await restorePhotos(target, created.id, entry, backup.photos, result);
    const newIds = await target.importItems(created.id, entry.items.map((item) => importItem(entry, item, keys, backup.photos)));
    const idFor = new Map(entry.items.map((item, i) => [item.id, newIds[i]!]));
    const order = entry.wishlistOrder.flatMap((id) => idFor.get(id) ?? []);
    if (order.length > 0) await target.saveWishlist(created.id, order);
    const cover = entry.collection.coverItemId === null ? undefined : idFor.get(entry.collection.coverItemId);
    if (cover !== undefined) await target.updateCollection(created.id, { coverItemId: cover, version: updated.version });
    result.collections += 1;
    result.items += newIds.length;
  }
  return result;
}
