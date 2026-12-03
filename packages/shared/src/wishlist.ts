import { z } from 'zod';
import { IdSchema } from './ids.js';
import type { Item } from './items.js';

export const WISHLIST_RANK_MAX = 5000;

export const WishlistOrderSchema = z.object({ itemIds: z.array(IdSchema).max(WISHLIST_RANK_MAX) });
export type WishlistOrder = z.infer<typeof WishlistOrderSchema>;

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, undefined, { numeric: true });

/** Ranked wish list items in their saved order, then any not ranked yet by name. */
export function rankWishlist(items: Item[], order: string[]): Item[] {
  const position = new Map(order.map((id, index) => [id, index]));
  return items
    .filter((item) => item.status === 'wishlist')
    .sort((a, b) => (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity) || byName(a, b));
}

export function wishlistRanks(items: Item[], order: string[]): Map<string, number> {
  return new Map(rankWishlist(items, order).map((item, index) => [item.id, index + 1]));
}
