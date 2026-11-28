export const IMAGES_PATH = '/images';

export const lookupImageKey = (lookupId: string, sourceId: string, ext: string): string =>
  `lookups/${lookupId}/${sourceId.replace(/[^A-Za-z0-9_-]/g, '-')}.${ext}`;
export const uploadImageKey = (sub: string, id: string, ext: string): string => `uploads/${sub}/${id}.${ext}`;

export function imageUrlFor(baseUrl: string, key: string): string {
  return key.startsWith('https://') ? key : `${baseUrl}${IMAGES_PATH}/${key}`;
}
