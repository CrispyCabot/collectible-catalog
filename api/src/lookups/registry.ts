import type { LookupId } from '@cc/shared';
import type { LookupSource } from './LookupSource.js';
import { mhMerchSource } from './mhMerch.js';

export const LOOKUP_SOURCES: Record<LookupId, LookupSource> = {
  monsterHighDolls: mhMerchSource,
};
