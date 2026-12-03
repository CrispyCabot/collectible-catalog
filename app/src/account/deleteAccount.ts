import type { AuthSession } from '@chrisbridewell/auth';
import { ApiError, apiFetch } from '../api/client.js';

export const APP_NAME = 'Collectible Catalog';

export async function deleteAccount(session: AuthSession): Promise<void> {
  try {
    await apiFetch<void>('/account', session.accessToken, { method: 'DELETE' });
  } catch (err) {
    const fromApi = err instanceof ApiError && err.code !== 'request_failed';
    throw new Error(fromApi ? err.message : "Your account couldn't be deleted. Check your connection and try again.");
  }
}
