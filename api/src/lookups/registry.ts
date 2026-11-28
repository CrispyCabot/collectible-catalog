import type { LookupId } from '@cc/shared';
import type { LookupSource } from './LookupSource.js';
import { monsterHighSource } from './monsterHigh.js';

export const LOOKUP_SOURCES: Record<LookupId, LookupSource> = {
  monsterHighDolls: monsterHighSource,
};
