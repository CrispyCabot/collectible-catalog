import { z } from 'zod';
import { MoneySchema } from './currency.js';
import { IdSchema } from './ids.js';
import type { Item } from './items.js';

export const ValuePointSchema = z.object({
  itemId: IdSchema,
  at: z.string(),
  value: MoneySchema.nullable(),
});
export type ValuePoint = z.infer<typeof ValuePointSchema>;

export interface TotalPoint {
  at: string;
  total: number;
}

export function itemHistory(points: ValuePoint[], itemId: string): ValuePoint[] {
  return points.filter((p) => p.itemId === itemId).sort((a, b) => a.at.localeCompare(b.at));
}

export function totalHistory(points: ValuePoint[], itemIds: Set<string>): TotalPoint[] {
  const latest = new Map<string, number>();
  const totals: TotalPoint[] = [];
  let total = 0;
  for (const point of [...points].sort((a, b) => a.at.localeCompare(b.at))) {
    if (!itemIds.has(point.itemId)) continue;
    total += (point.value ?? 0) - (latest.get(point.itemId) ?? 0);
    latest.set(point.itemId, point.value ?? 0);
    const last = totals.at(-1);
    if (last !== undefined && last.at.slice(0, 10) === point.at.slice(0, 10)) last.total = total;
    else totals.push({ at: point.at, total });
  }
  return totals;
}

export function valueChanges(before: Item | null, after: Item): ValuePoint[] {
  if (before === null ? after.value === null : before.value === after.value) return [];
  return [{ itemId: after.id, at: after.updatedAt, value: after.value }];
}
