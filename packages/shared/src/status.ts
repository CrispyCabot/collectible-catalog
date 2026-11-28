import { z } from 'zod';

export const STATUSES = ['owned', 'wishlist', 'notSearching'] as const;
export const StatusSchema = z.enum(STATUSES);
export type CollectibleStatus = z.infer<typeof StatusSchema>;

export const STATUS_LABELS: Record<CollectibleStatus, string> = {
  owned: 'Owned',
  wishlist: 'Wish list',
  notSearching: 'Not searching for',
};
