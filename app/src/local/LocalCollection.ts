import type { Collection, Item, ValuePoint } from '@cc/shared';

export interface LocalCollection {
  collection: Collection;
  items: Item[];
  wishlistOrder: string[];
  valueHistory: ValuePoint[];
}
