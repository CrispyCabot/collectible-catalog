import { LookupIdSchema } from '@cc/shared';
import { LOOKUP_SOURCES } from './registry.js';
import { refresh } from './refresh.js';

const args = process.argv.slice(2);
const lookupId = LookupIdSchema.parse(args.find((a) => !a.startsWith('--')) ?? 'monsterHighDolls');
const limit = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1] ?? Infinity);
const source = LOOKUP_SOURCES[lookupId];

if (args.includes('--write')) {
  await refresh({ lookupId }, { getRemainingTimeInMillis: () => Infinity, functionName: 'local' });
  console.log('refresh finished');
} else {
  const pages = (await source.listPages()).slice(0, limit);
  console.log(`${pages.length} pages`);
  let total = 0;
  for (const page of pages) {
    const entries = await source.parsePage(page);
    total += entries.length;
    console.log(`\n${page}: ${entries.length} entries`);
    for (const e of entries) console.log(`  ${e.name} | ${JSON.stringify(e.fields)} | ${e.imageUrl ?? 'no image'}`);
  }
  console.log(`\n${total} entries total`);
}
