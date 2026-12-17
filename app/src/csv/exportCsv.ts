import { STATUS_LABELS, toCsv, type Collection, type Item } from '@cc/shared';
import { imageUrl } from '../config.js';
import { saveTextFile } from '../native.js';

export const BASE_COLUMNS = ['Name', 'Status', 'Quantity', 'Value', 'Notes', 'Image', 'More images', 'Source'] as const;

export function exportCsv(collection: Collection, items: Item[]): string {
  const header = [...BASE_COLUMNS, ...collection.fields.map((f) => f.name)];
  const rows = items.map((item) => [
    item.name,
    STATUS_LABELS[item.status],
    String(item.quantity),
    item.value === null ? '' : String(item.value),
    item.notes,
    imageUrl(item.imageKey) ?? '',
    item.moreImageKeys.map((key) => imageUrl(key)).join(' '),
    item.source?.url ?? '',
    ...collection.fields.map((f) => {
      const value = item.fields[f.id];
      return value === undefined || value === null ? '' : String(value);
    }),
  ]);
  return toCsv([header, ...rows]);
}

export function downloadCsv(filename: string, csv: string): Promise<void> {
  return saveTextFile(filename, csv, 'text/csv;charset=utf-8');
}
