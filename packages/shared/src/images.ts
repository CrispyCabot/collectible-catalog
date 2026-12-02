export const IMAGES_PATH = '/images';

export const lookupImageKey = (lookupId: string, sourceId: string, ext: string): string =>
  `lookups/${lookupId}/${sourceId.replace(/[^A-Za-z0-9_-]/g, '-')}.${ext}`;

export const uploadedImageKey = (sub: string, imageId: string): string => `uploads/${sub}/${imageId}.webp`;

/** The image id when `imageKey` is a re-encoded upload owned by `sub`, otherwise null. */
export function ownedImageId(imageKey: string, sub: string): string | null {
  const prefix = `uploads/${sub}/`;
  if (!imageKey.startsWith(prefix) || !imageKey.endsWith('.webp')) return null;
  const id = imageKey.slice(prefix.length, -'.webp'.length);
  return /^[0-9a-f-]{36}$/.test(id) ? id : null;
}

export function imageUrlFor(baseUrl: string, key: string): string {
  return key.startsWith('https://') ? key : `${baseUrl}${IMAGES_PATH}/${key}`;
}
