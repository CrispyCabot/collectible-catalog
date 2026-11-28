import type { CollectionSummary } from './collections.js';

export interface PublicCollectionSummary extends CollectionSummary {
  ownerName: string;
}
