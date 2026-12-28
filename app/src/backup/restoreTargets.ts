import type { AccountSummary, Collection } from '@cc/shared';
import { apiFetch, json } from '../api/client.js';
import { importItemsToAccount, uploadImageToAccount } from '../api/queries.js';
import {
  addLocalPhoto,
  createLocalCollection,
  importLocalItems,
  localAccountSummary,
  saveLocalWishlist,
  updateLocalCollection,
} from '../local/deviceCatalog.js';
import type { RestoreTarget } from './RestoreTarget.js';

function collectionsLeft({ limits, usage }: AccountSummary): number {
  return Math.max(limits.collections - usage.collections, 0);
}

export function deviceTarget(): RestoreTarget {
  const summary = localAccountSummary();
  return {
    features: summary.features,
    collectionsLeft: collectionsLeft(summary),
    createCollection: createLocalCollection,
    updateCollection: updateLocalCollection,
    addPhoto: (_collectionId, photo) => addLocalPhoto(photo),
    importItems: importLocalItems,
    saveWishlist: async (collectionId, itemIds) => {
      await saveLocalWishlist(collectionId, itemIds);
    },
  };
}

export async function accountTarget(token: string): Promise<RestoreTarget> {
  const summary = await apiFetch<AccountSummary>('/account', token);
  return {
    features: summary.features,
    collectionsLeft: collectionsLeft(summary),
    createCollection: async (input) => (await apiFetch<{ collection: Collection }>('/collections', token, json('POST', input))).collection,
    updateCollection: async (id, changes) =>
      (await apiFetch<{ collection: Collection }>(`/collections/${id}`, token, json('PATCH', changes))).collection,
    addPhoto: (collectionId, photo) => uploadImageToAccount(token, collectionId, photo),
    importItems: (collectionId, items) => importItemsToAccount(token, collectionId, items),
    saveWishlist: async (collectionId, itemIds) => {
      await apiFetch(`/collections/${collectionId}/wishlist`, token, json('PUT', { itemIds }));
    },
  };
}
