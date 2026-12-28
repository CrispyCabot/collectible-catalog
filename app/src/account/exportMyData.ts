import { BACKUP_FORMAT, BACKUP_VERSION, type AccountSettings, type AccountSummary, type CollectionSummary, type CollectionView, type Item, type ValuePoint } from '@cc/shared';
import { apiFetch } from '../api/client.js';
import { imageUrl } from '../config.js';

function withPhotoLinks(item: Item) {
  return { ...item, imageUrl: imageUrl(item.imageKey), moreImageUrls: item.moreImageKeys.map((key) => imageUrl(key)) };
}

/** One collection at a time, so a large account stays well under the API's request rate. The file is also a backup that can be restored. */
export async function exportMyData(token: string, onProgress: (done: number, total: number) => void): Promise<string> {
  const account = await apiFetch<AccountSummary>('/account', token);
  const { settings } = await apiFetch<{ settings: AccountSettings }>('/settings', token);
  const { collections: summaries } = await apiFetch<{ collections: CollectionSummary[] }>('/collections', token);
  const collections = [];
  for (const [index, summary] of summaries.entries()) {
    onProgress(index, summaries.length);
    const view = await apiFetch<CollectionView>(`/collections/${summary.id}`, token);
    const { points } = await apiFetch<{ points: ValuePoint[] }>(`/collections/${summary.id}/value-history`, token);
    collections.push({
      collection: view.collection,
      items: view.items.map(withPhotoLinks),
      wishlistOrder: view.wishlistOrder,
      valueHistory: points,
    });
  }
  onProgress(summaries.length, summaries.length);
  return JSON.stringify(
    { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), account, settings, collections, photos: {} },
    null,
    2,
  );
}
