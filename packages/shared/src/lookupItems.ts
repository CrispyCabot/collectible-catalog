import type { CustomField } from './fields.js';
import type { ItemSource, ParsedItemInput } from './items.js';
import { LOOKUP_DEFINITIONS, type LookupEntry, type LookupId } from './lookups.js';

/** The lookup's fields, matched to the collection's text fields by name, with any missing ones added. */
export function withLookupFields(
  fields: CustomField[],
  lookupId: LookupId,
  newFieldId: () => string,
): { fields: CustomField[]; idByKey: Record<string, string> } {
  const next = [...fields];
  const idByKey: Record<string, string> = {};
  for (const { key, name } of LOOKUP_DEFINITIONS[lookupId].fields) {
    const existing = next.find((f) => f.name.toLowerCase() === name.toLowerCase() && f.type === 'text');
    if (existing !== undefined) {
      idByKey[key] = existing.id;
    } else {
      const field: CustomField = { id: newFieldId(), type: 'text', name };
      next.push(field);
      idByKey[key] = field.id;
    }
  }
  return { fields: next, idByKey };
}

export function matchesLookupFilters(entry: LookupEntry, filters: Record<string, string[]>): boolean {
  return Object.entries(filters).every(([key, values]) => values.length === 0 || values.includes(entry.fields[key] ?? ''));
}

export function lookupEntryItem(
  lookupId: LookupId,
  entry: LookupEntry,
  idByKey: Record<string, string>,
): { input: ParsedItemInput; source: ItemSource } {
  return {
    input: {
      name: entry.name,
      imageKey: entry.imageKey,
      moreImageKeys: [],
      value: null,
      status: 'notSearching',
      quantity: 1,
      notes: '',
      fields: Object.fromEntries(
        Object.entries(entry.fields)
          .filter(([key]) => idByKey[key] !== undefined)
          .map(([key, value]) => [idByKey[key]!, value]),
      ),
    },
    source: { lookupId, sourceId: entry.sourceId, url: entry.url },
  };
}

export const lookupSourceKey = (source: Pick<ItemSource, 'lookupId' | 'sourceId'>): string => `${source.lookupId}:${source.sourceId}`;
