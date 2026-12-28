import type { RestoreResult } from './RestoreResult.js';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function describeRestore(result: RestoreResult): string[] {
  const lines = [`Restored ${plural(result.collections, 'collection', 'collections')} with ${plural(result.items, 'item', 'items')}.`];
  if (result.skippedCollections.length > 0) {
    lines.push(`Left out because the plan's collection limit is reached: ${result.skippedCollections.join(', ')}.`);
  }
  if (result.droppedPhotos > 0) {
    lines.push(`${plural(result.droppedPhotos, 'photo was', 'photos were')} left out because the plan's photo limit is reached.`);
  }
  return lines;
}
