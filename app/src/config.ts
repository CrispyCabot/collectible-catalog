import { imageUrlFor } from '@cc/shared';
import type { AppConfig } from './AppConfig.js';
import { isLocalPhotoKey, localPhotoUrl } from './local/localPhotos.js';

function required(name: string, value: string | undefined): string {
  if (value === undefined || value === '') {
    throw new Error(`Missing ${name}. Run \`npm run dev:env\` for local development.`);
  }
  return value;
}

let cached: AppConfig | null = null;

export function getConfig(): AppConfig {
  const env = import.meta.env;
  cached ??= {
    apiUrl: required('VITE_API_URL', env.VITE_API_URL).replace(/\/$/, ''),
    userPoolId: required('VITE_USER_POOL_ID', env.VITE_USER_POOL_ID),
    userPoolClientId: required('VITE_USER_POOL_CLIENT_ID', env.VITE_USER_POOL_CLIENT_ID),
    imageBaseUrl: (env.VITE_IMAGE_BASE_URL || window.location.origin).replace(/\/$/, ''),
    webUrl: (env.VITE_WEB_URL || window.location.origin).replace(/\/$/, ''),
  };
  return cached;
}

export function imageUrl(key: string | null): string | null {
  if (key === null) return null;
  return isLocalPhotoKey(key) ? localPhotoUrl(key) : imageUrlFor(getConfig().imageBaseUrl, key);
}
