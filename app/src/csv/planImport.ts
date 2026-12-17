import { IMAGES_PATH, MAX_PHOTOS_PER_ITEM, STATUSES, STATUS_LABELS, parseCsv, type CollectibleStatus, type CustomField, type FieldValues, type ItemInput } from '@cc/shared';
import { getConfig } from '../config.js';
import { BASE_COLUMNS } from './exportCsv.js';
import type { ImportPlan } from './ImportPlan.js';

const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

const STATUS_BY_NAME = new Map<string, CollectibleStatus>(
  STATUSES.flatMap((s) => [
    [norm(s), s],
    [norm(STATUS_LABELS[s]), s],
  ]),
);

function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  if (cleaned === '') return null;
  const amount = Number(cleaned);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function parseImage(raw: string): string | null {
  const own = `${getConfig().imageBaseUrl}${IMAGES_PATH}/`;
  return raw.startsWith(own) ? raw.slice(own.length) : null;
}

export function planImport(text: string, existing: CustomField[], addNewColumns: boolean): ImportPlan {
  const [header = [], ...rows] = parseCsv(text);
  const base = new Map(BASE_COLUMNS.map((c) => [norm(c), c]));
  const fields = existing.map((f) => (f.type === 'enum' ? { ...f, options: [...f.options] } : f));
  const fieldByName = new Map(fields.map((f) => [norm(f.name), f]));
  const columns: ({ kind: 'base'; name: (typeof BASE_COLUMNS)[number] } | { kind: 'field'; field: CustomField } | null)[] = [];
  const matchedColumns: string[] = [];
  const newFieldNames: string[] = [];
  const ignoredColumns: string[] = [];

  for (const raw of header) {
    const name = raw.trim();
    const key = norm(name);
    const baseName = base.get(key);
    const field = fieldByName.get(key);
    if (baseName !== undefined) {
      columns.push(baseName === 'Source' ? null : { kind: 'base', name: baseName });
      matchedColumns.push(name);
    } else if (field !== undefined) {
      columns.push({ kind: 'field', field });
      matchedColumns.push(name);
    } else if (addNewColumns && name !== '' && fields.length < 40) {
      const created: CustomField = { id: crypto.randomUUID(), type: 'text', name: name.slice(0, 60) };
      fields.push(created);
      fieldByName.set(key, created);
      columns.push({ kind: 'field', field: created });
      newFieldNames.push(name);
    } else {
      columns.push(null);
      if (name !== '') ignoredColumns.push(name);
    }
  }

  const items: ItemInput[] = [];
  let skippedRows = 0;
  for (const row of rows) {
    const item: ItemInput & { fields: FieldValues } = { name: '', fields: {} };
    row.forEach((raw, i) => {
      const column = columns[i];
      const cell = raw.trim();
      if (column == null || cell === '') return;
      if (column.kind === 'field') {
        const { field } = column;
        if (field.type === 'currency') {
          const amount = parseAmount(cell);
          if (amount !== null) item.fields[field.id] = amount;
        } else if (field.type === 'enum') {
          if (!field.options.includes(cell) && field.options.length < 100) field.options.push(cell.slice(0, 80));
          if (field.options.includes(cell)) item.fields[field.id] = cell;
        } else item.fields[field.id] = cell.slice(0, 2000);
        return;
      }
      if (column.name === 'Name') item.name = cell.slice(0, 200);
      else if (column.name === 'Status') item.status = STATUS_BY_NAME.get(norm(cell)) ?? 'owned';
      else if (column.name === 'Quantity') item.quantity = Math.min(Math.max(Math.trunc(Number(cell)) || 0, 0), 9999);
      else if (column.name === 'Value') item.value = parseAmount(cell);
      else if (column.name === 'Notes') item.notes = cell.slice(0, 4000);
      else if (column.name === 'Image') item.imageKey = parseImage(cell);
      else if (column.name === 'More images') {
        item.moreImageKeys = cell
          .split(/\s+/)
          .map(parseImage)
          .filter((key): key is string => key !== null)
          .slice(0, MAX_PHOTOS_PER_ITEM - 1);
      }
    });
    if (item.name === '') skippedRows += 1;
    else items.push(item);
  }
  return { items, fields, matchedColumns, newFieldNames, ignoredColumns, skippedRows };
}
