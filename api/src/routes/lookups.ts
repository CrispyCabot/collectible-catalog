import {
  LOOKUP_IDS,
  LookupIdSchema,
  RunLookupSchema,
  lookupEntryItem,
  lookupSourceKey,
  matchesLookupFilters,
  withLookupFields,
  type LookupId,
  type LookupResult,
} from '@cc/shared';
import type { Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { getOwnedCollection, updateCollection } from '../db/collections.js';
import { listItems, listSourceKeys, newItem, putItems } from '../db/items.js';
import { getLookup, listEntries } from '../db/lookups.js';
import { ApiError } from '../errors.js';
import { accountFor } from '../limits/accountFor.js';
import { limitReached } from '../limits/limitReached.js';

const FACET_KEYS = ['generation', 'character', 'line', 'year'];

export function lookupIdOf(raw: string | undefined): LookupId {
  const parsed = LookupIdSchema.safeParse(raw);
  if (!parsed.success) throw new ApiError(404, 'not_found', 'Not found');
  return parsed.data;
}

export function registerLookupRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.get('/lookups', async (c) => c.json({ lookups: await Promise.all(LOOKUP_IDS.map(getLookup)) }));

  app.get('/lookups/:lookupId/facets', async (c) => {
    const entries = await listEntries(lookupIdOf(c.req.param('lookupId')));
    const facets: Record<string, Record<string, number>> = {};
    for (const key of FACET_KEYS) facets[key] = {};
    for (const entry of entries) {
      for (const key of FACET_KEYS) {
        const value = entry.fields[key];
        if (value !== undefined) facets[key]![value] = (facets[key]![value] ?? 0) + 1;
      }
    }
    return c.json({ facets });
  });

  /** Collections kept on a device without an account add these entries themselves. */
  app.post('/lookups/:lookupId/matches', async (c) => {
    const lookupId = lookupIdOf(c.req.param('lookupId'));
    const { filters } = RunLookupSchema.parse(await c.req.json());
    const entries = (await listEntries(lookupId))
      .filter((entry) => matchesLookupFilters(entry, filters))
      .map(({ runId: _runId, ...entry }) => entry);
    return c.json({ entries });
  });

  app.post('/collections/:id/lookups/:lookupId', requireAuth, async (c) => {
    const lookupId = lookupIdOf(c.req.param('lookupId'));
    const collection = await getOwnedCollection(c.req.param('id'), c.get('user').sub);
    if (collection === null) throw new ApiError(404, 'not_found', 'Not found');
    const { filters } = RunLookupSchema.parse(await c.req.json().catch(() => ({})));

    const [entries, existing] = await Promise.all([listEntries(lookupId), listSourceKeys(collection.id)]);
    const matching = entries.filter((entry) => matchesLookupFilters(entry, filters));
    const fresh = matching.filter((entry) => !existing.has(lookupSourceKey({ lookupId, sourceId: entry.sourceId })));
    const account = await accountFor(c.get('user'));
    const allowed = account.limits.itemsPerCollection;
    const itemCount = (await listItems(collection.id)).length;
    if (itemCount + fresh.length > allowed) {
      throw limitReached(
        account,
        allowed,
        'items per collection',
        `This would add ${fresh.length} and the collection has ${itemCount}. Narrow the filters or delete some items first.`,
      );
    }

    const { fields, idByKey } = withLookupFields(collection.fields, lookupId, () => crypto.randomUUID());
    if (fields.length !== collection.fields.length) {
      await updateCollection(collection.id, collection.ownerId, { fields }, collection.version);
    }

    const items = fresh.map((entry) => {
      const { input, source } = lookupEntryItem(lookupId, entry, idByKey);
      return newItem(input, source);
    });
    await putItems(collection.id, items);
    const result: LookupResult = { added: items.length, skipped: matching.length - items.length };
    return c.json(result);
  });
}
