import type { Collection } from './collections.js';
import type { Currency } from './currency.js';
import type { Item } from './items.js';

export interface CollectionView {
  collection: Collection;
  items: Item[];
  isOwner: boolean;
  currency: Currency;
  ownerName: string;
  wishlistOrder: string[];
}
