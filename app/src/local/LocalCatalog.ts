import type { AccountSettings } from '@cc/shared';
import type { LocalCollection } from './LocalCollection.js';

export interface LocalCatalog {
  settings: AccountSettings;
  collections: LocalCollection[];
}
