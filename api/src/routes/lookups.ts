import {
  LOOKUP_DEFINITIONS,
  LOOKUP_IDS,
  LookupIdSchema,
  RunLookupSchema,
  type CustomField,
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

function withLookupFields(fields: CustomField[], lookupId: LookupId): { fields: CustomField[]; idByKey: Record<string, string> } {
  const next = [...fields];
  const idByKey: Record<string, string> = {};
  for (const { key, name } of LOOKUP_DEFINITIONS[lookupId].fields) {
    const existing = next.find((f) => f.name.toLowerCase() === name.toLowerCase() && f.type === 'text');
    if (existing !== undefined) {
      idByKey[key] = existing.id;
    } else {
      const field: CustomField = { id: crypto.randomUUID(), type: 'text', name };
      next.push(field);
      idByKey[key] = field.id;
    }
  }
  return { fields: next, idByKey };
}

export function registerLookupRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.get('/lookups', requireAuth, async (c) => c.json({ lookups: await Promise.all(LOOKUP_IDS.map(getLookup)) }));

  app.get('/lookups/:lookupId/facets', requireAuth, async (c) => {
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

  app.post('/collections/:id/lookups/:lookupId', requireAuth, async (c) => {
    const lookupId = lookupIdOf(c.req.param('lookupId'));
    const collection = await getOwnedCollection(c.req.param('id'), c.get('user').sub);
    if (collection === null) throw new ApiError(404, 'not_found', 'Not found');
    const { filters } = RunLookupSchema.parse(await c.req.json().catch(() => ({})));

    const [entries, existing] = await Promise.all([listEntries(lookupId), listSourceKeys(collection.id)]);
    const matching = entries.filter((entry) =>
      Object.entries(filters).every(([key, values]) => values.length === 0 || values.includes(entry.fields[key] ?? '')),
    );
    const fresh = matching.filter((entry) => !existing.has(`${lookupId}:${entry.sourceId}`));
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

    const { fields, idByKey } = withLookupFields(collection.fields, lookupId);
    if (fields.length !== collection.fields.length) {
      await updateCollection(collection.id, collection.ownerId, { fields }, collection.version);
    }

    const items = fresh.map((entry) =>
      newItem(
        {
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
        { lookupId, sourceId: entry.sourceId, url: entry.url },
      ),
    );
    await putItems(collection.id, items);
    const result: LookupResult = { added: items.length, skipped: matching.length - items.length };
    return c.json(result);
  });
}
