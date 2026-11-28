import { STATUS_LABELS, toCsv, type Collection, type Item } from '@cc/shared';
import { imageUrl } from '../config.js';

export const BASE_COLUMNS = ['Name', 'Status', 'Quantity', 'Value', 'Notes', 'Image', 'Source'] as const;

export function exportCsv(collection: Collection, items: Item[]): string {
  const header = [...BASE_COLUMNS, ...collection.fields.map((f) => f.name)];
  const rows = items.map((item) => [
    item.name,
    STATUS_LABELS[item.status],
    String(item.quantity),
    item.value === null ? '' : String(item.value),
    item.notes,
    imageUrl(item.imageKey) ?? '',
    item.source?.url ?? '',
    ...collection.fields.map((f) => {
      const value = item.fields[f.id];
      return value === undefined || value === null ? '' : String(value);
    }),
  ]);
  return toCsv([header, ...rows]);
}

export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
