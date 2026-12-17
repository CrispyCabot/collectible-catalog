import { ownedImageId } from '@cc/shared';
import { addImageCollection, deleteImageRecord, getImage, removeImageCollection } from '../db/images.js';
import { listImageKeys } from '../db/items.js';
import { ApiError } from '../errors.js';
import type { ImageRecord } from './ImageRecord.js';
import { removeObject } from './store.js';

const ORPHAN_AGE_MS = 60 * 60 * 1000;

type KeyKind = { kind: 'shared' } | { kind: 'invalid' } | { kind: 'outside' } | { kind: 'upload'; imageId: string };

/** Uploads must be the caller's own; lookup photos and pre-limit uploads are left as they are, and outside links are refused. */
function classify(imageKey: string, sub: string): KeyKind {
  if (imageKey.startsWith('https://')) return { kind: 'outside' };
  if (imageKey.startsWith('lookups/')) return { kind: 'shared' };
  const imageId = ownedImageId(imageKey, sub);
  if (imageId !== null) return { kind: 'upload', imageId };
  return imageKey.startsWith(`uploads/${sub}/`) ? { kind: 'shared' } : { kind: 'invalid' };
}

async function claim(sub: string, collectionId: string, imageKey: string): Promise<boolean> {
  const kind = classify(imageKey, sub);
  if (kind.kind === 'invalid' || kind.kind === 'outside') return false;
  if (kind.kind === 'shared') return true;
  const image = await getImage(sub, kind.imageId);
  if (image === null) return false;
  if (!image.collectionIds.includes(collectionId)) await addImageCollection(sub, kind.imageId, collectionId);
  return true;
}

export async function claimImages(sub: string, collectionId: string, imageKeys: string[], previous: string[]): Promise<void> {
  for (const imageKey of new Set(imageKeys)) {
    if (previous.includes(imageKey)) continue;
    if (classify(imageKey, sub).kind === 'outside') {
      throw new ApiError(400, 'outside_image', 'Upload the photo instead. Links to photos on other sites are not accepted.');
    }
    if (!(await claim(sub, collectionId, imageKey))) {
      throw new ApiError(400, 'invalid_image', 'That photo was not uploaded from this account.');
    }
  }
}

/** Keys an import may not use, which it drops instead of failing the whole batch. */
export async function claimImportImages(sub: string, collectionId: string, imageKeys: string[]): Promise<Set<string>> {
  const rejected = new Set<string>();
  for (const key of new Set(imageKeys)) {
    if (!(await claim(sub, collectionId, key))) rejected.add(key);
  }
  return rejected;
}

async function deleteImage(sub: string, image: Pick<ImageRecord, 'imageId' | 'imageKey'>): Promise<void> {
  await removeObject(image.imageKey);
  await deleteImageRecord(sub, image.imageId);
}

/** Deletes uploaded photos no longer used by any collection. Call after the items are changed or gone. */
export async function releaseImages(sub: string, collectionId: string, imageKeys: string[]): Promise<void> {
  const owned = [...new Set(imageKeys)].flatMap((key) => {
    const imageId = ownedImageId(key, sub);
    return imageId === null ? [] : [imageId];
  });
  if (owned.length === 0) return;
  const stillUsed = await listImageKeys(collectionId);
  for (const imageId of owned) {
    const image = await getImage(sub, imageId);
    if (image === null || stillUsed.has(image.imageKey)) continue;
    const elsewhere = image.collectionIds.filter((id) => id !== collectionId);
    if (elsewhere.length === 0) await deleteImage(sub, image);
    else if (elsewhere.length < image.collectionIds.length) await removeImageCollection(sub, imageId, collectionId);
  }
}

/** Uploads never saved on an item would otherwise count against the image limit forever. */
export async function releaseOrphans(sub: string, images: ImageRecord[]): Promise<ImageRecord[]> {
  const cutoff = Date.now() - ORPHAN_AGE_MS;
  const orphans = images.filter((i) => i.collectionIds.length === 0 && Date.parse(i.createdAt) < cutoff);
  for (const orphan of orphans) await deleteImage(sub, orphan);
  return images.filter((i) => !orphans.includes(i));
}
