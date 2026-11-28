import type { ParsedEntry } from './ParsedEntry.js';

export interface LookupSource {
  listPages(): Promise<string[]>;
  parsePage(page: string): Promise<ParsedEntry[]>;
}
