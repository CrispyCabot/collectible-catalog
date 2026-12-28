import { deletePhoto, readPhotos, writePhoto } from './localDb.js';
import type { LocalPhoto } from './LocalPhoto.js';

export const LOCAL_PHOTO_PREFIX = 'local/';
const ORPHAN_AGE_MS = 60 * 60 * 1000;
const QUALITY = 0.85;

const photos = new Map<string, LocalPhoto>();
const urls = new Map<string, string>();

export const isLocalPhotoKey = (key: string): boolean => key.startsWith(LOCAL_PHOTO_PREFIX);

function remember(photo: LocalPhoto): void {
  photos.set(photo.key, photo);
  urls.set(photo.key, URL.createObjectURL(photo.blob));
}

export async function loadLocalPhotos(): Promise<void> {
  for (const photo of await readPhotos()) remember(photo);
}

/** Empty for a photo that is no longer on this device. */
export function localPhotoUrl(key: string): string {
  return urls.get(key) ?? '';
}

export function localPhotoBlob(key: string): Blob | null {
  return photos.get(key)?.blob ?? null;
}

export function localPhotoCount(): number {
  return photos.size;
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/** Shrinks the photo like an upload to an account does. Browsers that cannot write WebP, such as older Safari, give a JPEG. */
async function reencode(source: Blob, maxEdgePx: number): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, maxEdgePx / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const webp = await toBlob(canvas, 'image/webp');
  if (webp !== null && webp.type === 'image/webp') return webp;
  const jpeg = await toBlob(canvas, 'image/jpeg');
  if (jpeg === null) throw new Error('This photo could not be read.');
  return jpeg;
}

export async function storeLocalPhoto(source: Blob, maxEdgePx: number): Promise<string> {
  const blob = await reencode(source, maxEdgePx);
  const photo: LocalPhoto = {
    key: `${LOCAL_PHOTO_PREFIX}${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`,
    blob,
    createdAt: new Date().toISOString(),
  };
  await writePhoto(photo);
  remember(photo);
  return photo.key;
}

/** Keeps photos added in the last hour, which an open item editor may not have saved yet. */
export async function pruneLocalPhotos(used: Set<string>): Promise<void> {
  const cutoff = Date.now() - ORPHAN_AGE_MS;
  for (const photo of [...photos.values()]) {
    if (used.has(photo.key) || Date.parse(photo.createdAt) >= cutoff) continue;
    await deletePhoto(photo.key);
    URL.revokeObjectURL(urls.get(photo.key)!);
    photos.delete(photo.key);
    urls.delete(photo.key);
  }
}

export function forgetLocalPhotos(): void {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  photos.clear();
  urls.clear();
}
