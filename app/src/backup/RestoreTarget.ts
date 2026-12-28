import type { Collection, CreateCollectionInput, ImportItem, PlanFeatures, UpdateCollection } from '@cc/shared';

/** Where a backup is restored: this device or the signed-in account. */
export interface RestoreTarget {
  features: PlanFeatures;
  collectionsLeft: number;
  createCollection: (input: CreateCollectionInput) => Promise<Collection>;
  updateCollection: (id: string, changes: UpdateCollection) => Promise<Collection>;
  addPhoto: (collectionId: string, photo: Blob) => Promise<string>;
  importItems: (collectionId: string, items: ImportItem[]) => Promise<string[]>;
  saveWishlist: (collectionId: string, itemIds: string[]) => Promise<void>;
}
