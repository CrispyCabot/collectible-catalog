import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import {
  LOOKUP_IDS,
  LOOKUP_SUGGESTION_PATH,
  STATUSES,
  WISHLIST_RANK_MAX,
  formatMoney,
  imageUrlFor,
  itemHistory,
  rankWishlist,
  spareCount,
  totalHistory,
  wishlistRanks,
  type Collection,
  type CollectionSummary,
  type CollectionView,
  type FieldValues,
  type Item,
  type ItemInput,
  type Lookup,
  type LookupResult,
  type ValuePoint,
  VisibilitySchema,
} from '@cc/shared';
import { z } from 'zod';

export type ApiCaller = (path: string, init?: { method?: string; body?: unknown }) => Promise<Response>;

class ToolError extends Error {}

async function call<T>(api: ApiCaller, path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await api(path, init);
  if (res.status === 204) return undefined as T;
  const payload = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
  if (!res.ok) {
    if (res.status === 404) throw new ToolError('Not found. Check the collection and item ids (list_collections and list_items show them).');
    if (payload.error?.code === 'validation_error') throw new ToolError('The collectible catalog rejected those values as invalid.');
    throw new ToolError(payload.error?.message ?? `Request failed with status ${res.status}`);
  }
  return payload as T;
}

function ok(value: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}

function fail(err: unknown): CallToolResult {
  const message = err instanceof ToolError ? err.message : 'Something went wrong talking to the collectible catalog.';
  if (!(err instanceof ToolError)) console.error('mcp tool error', err);
  return { isError: true, content: [{ type: 'text', text: message }] };
}

function run(fn: () => Promise<unknown>): Promise<CallToolResult> {
  return fn().then(ok, fail);
}

const getView = (api: ApiCaller, id: string) => call<CollectionView>(api, `/collections/${id}`);

function fieldsByName(collection: Collection, values: FieldValues): Record<string, string | number> {
  const named: Record<string, string | number> = {};
  for (const field of collection.fields) {
    const value = values[field.id];
    if (value !== undefined && value !== null) named[field.name] = value;
  }
  return named;
}

function fieldsById(collection: Collection, named: Record<string, string | number>): FieldValues {
  const values: FieldValues = {};
  for (const [name, value] of Object.entries(named)) {
    const field = collection.fields.find((f) => f.name.toLowerCase() === name.trim().toLowerCase());
    if (field === undefined) {
      throw new ToolError(`"${name}" is not a field of this collection. Its fields are: ${collection.fields.map((f) => f.name).join(', ') || 'none'}.`);
    }
    if (field.type === 'enum' && !field.options.includes(String(value))) {
      throw new ToolError(`"${value}" is not a choice for ${field.name}. The choices are: ${field.options.join(', ')}.`);
    }
    if (field.type === 'currency' && !Number.isFinite(Number(value))) throw new ToolError(`${field.name} needs a number.`);
    values[field.id] = field.type === 'currency' ? Number(value) : String(value);
  }
  return values;
}

function describeItem(view: CollectionView, imageBaseUrl: string) {
  const ranks = wishlistRanks(view.items, view.wishlistOrder);
  return (item: Item) => ({
    id: item.id,
    name: item.name,
    status: item.status,
    wishlistRank: ranks.get(item.id) ?? null,
    quantity: item.quantity,
    spares: spareCount(item),
    value: item.value,
    notes: item.notes,
    fields: fieldsByName(view.collection, item.fields),
    imageUrl: item.imageKey === null ? null : imageUrlFor(imageBaseUrl, item.imageKey),
    moreImageUrls: item.moreImageKeys.map((key) => imageUrlFor(imageBaseUrl, key)),
    sourceUrl: item.source?.url ?? null,
  });
}

function toInput(item: Item): ItemInput {
  const { id: _id, source: _source, createdAt: _c, updatedAt: _u, ...input } = item;
  return input;
}

const collectionIdArg = z.string().describe('Collection id from list_collections.');
const itemIdArg = z.string().describe('Item id from list_items.');
const statusArg = z.enum(STATUSES).describe('owned, wishlist (on the wish list) or notSearching (not searching for).');
const fieldsArg = z
  .record(z.string(), z.union([z.string(), z.number()]))
  .describe('Custom field values keyed by field name, as get_collection lists them. List fields only take one of their choices.');
const itemFields = {
  status: statusArg.optional(),
  quantity: z.number().int().min(0).max(9999).optional().describe('How many are owned. Anything over 1 puts the spares on the trade list.'),
  value: z.number().nonnegative().nullable().optional().describe("Value in the owner's currency, or null to clear it."),
  notes: z.string().max(4000).optional(),
  fields: fieldsArg.optional(),
};

export function createMcpServer(api: ApiCaller, imageBaseUrl: string): McpServer {
  const server = new McpServer(
    { name: 'collectible-catalog', version: '1.0.0' },
    {
      instructions:
        'Tools for a catalog of collectibles of any kind. A collection holds items; each item has a name, a status ' +
        '(owned, wishlist, notSearching), how many are owned, an optional value and custom fields defined per collection. ' +
        'Items owned more than once are on the trade list. Wish list items are ranked, 1 being the most wanted. ' +
        'Start with list_collections, then get_collection. Collections someone keeps in the app without an account stay on their ' +
        'device and are not reachable here until they sign in there and move them into their account.',
    },
  );

  server.registerTool(
    'list_collections',
    {
      title: 'List collections',
      description: 'Lists your collections with their item counts, most recently updated first.',
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const { collections } = await call<{ collections: CollectionSummary[] }>(api, '/collections');
        return {
          collections: [...collections]
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map(({ theme: _theme, coverImageKey: _cover, ...c }) => c),
        };
      }),
  );

  server.registerTool(
    'get_collection',
    {
      title: 'Get a collection',
      description: 'Returns a collection’s settings, its custom fields (with the choices of list fields), its counts by status and its owned value.',
      inputSchema: { collectionId: collectionIdArg },
      annotations: { readOnlyHint: true },
    },
    ({ collectionId }) =>
      run(async () => {
        const view = await getView(api, collectionId);
        const { collection, items, currency } = view;
        const owned = items.filter((i) => i.status === 'owned');
        return {
          id: collection.id,
          name: collection.name,
          description: collection.description,
          visibility: collection.visibility,
          showValue: collection.showValue,
          currency,
          fields: collection.fields.map((f) => ({ name: f.name, type: f.type, ...(f.type === 'enum' ? { choices: f.options } : {}) })),
          counts: Object.fromEntries(STATUSES.map((s) => [s, items.filter((i) => i.status === s).length])),
          forTrade: items.filter((i) => spareCount(i) > 0).length,
          ownedValue: formatMoney(owned.reduce((sum, i) => sum + (i.value ?? 0), 0), currency),
        };
      }),
  );

  server.registerTool(
    'list_items',
    {
      title: 'List items',
      description:
        'Lists items in a collection, sorted by name, or by wish list rank (most wanted first) when status is wishlist. ' +
        'Filter by status, by text in the name or fields, or to the trade list.',
      inputSchema: {
        collectionId: collectionIdArg,
        status: statusArg.optional(),
        search: z.string().optional().describe('Case-insensitive text to find in the name or field values.'),
        forTrade: z.boolean().optional().describe('Only items owned more than once.'),
        limit: z.number().int().min(1).max(500).default(100),
        offset: z.number().int().min(0).default(0),
      },
      annotations: { readOnlyHint: true },
    },
    ({ collectionId, status, search, forTrade, limit, offset }) =>
      run(async () => {
        const view = await getView(api, collectionId);
        const needle = search?.trim().toLowerCase() ?? '';
        const ordered =
          status === 'wishlist'
            ? rankWishlist(view.items, view.wishlistOrder)
            : [...view.items].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
        const matching = ordered
          .filter((i) => status === undefined || i.status === status)
          .filter((i) => forTrade !== true || spareCount(i) > 0)
          .filter(
            (i) =>
              needle === '' ||
              i.name.toLowerCase().includes(needle) ||
              Object.values(i.fields).some((v) => typeof v === 'string' && v.toLowerCase().includes(needle)),
          );
        return { total: matching.length, currency: view.currency, items: matching.slice(offset, offset + limit).map(describeItem(view, imageBaseUrl)) };
      }),
  );

  server.registerTool(
    'add_item',
    {
      title: 'Add an item',
      description: 'Adds an item to a collection. Status defaults to owned and quantity to 1.',
      inputSchema: { collectionId: collectionIdArg, name: z.string().min(1).max(200), ...itemFields },
    },
    ({ collectionId, name, status, quantity, value, notes, fields }) =>
      run(async () => {
        const view = await getView(api, collectionId);
        const input: ItemInput = {
          name,
          status: status ?? 'owned',
          quantity: quantity ?? 1,
          value: value ?? null,
          notes: notes ?? '',
          fields: fieldsById(view.collection, fields ?? {}),
        };
        const { item } = await call<{ item: Item }>(api, `/collections/${collectionId}/items`, { method: 'POST', body: input });
        return describeItem(view, imageBaseUrl)(item);
      }),
  );

  server.registerTool(
    'update_item',
    {
      title: 'Update an item',
      description: 'Changes an item. Only the values given change; fields given are merged into its existing field values.',
      inputSchema: { collectionId: collectionIdArg, itemId: itemIdArg, name: z.string().min(1).max(200).optional(), ...itemFields },
      annotations: { idempotentHint: true },
    },
    ({ collectionId, itemId, name, status, quantity, value, notes, fields }) =>
      run(async () => {
        const view = await getView(api, collectionId);
        const existing = view.items.find((i) => i.id === itemId);
        if (existing === undefined) throw new ToolError('Item not found in that collection. Call list_items to see its items.');
        const input: ItemInput = {
          ...toInput(existing),
          ...(name === undefined ? {} : { name }),
          ...(status === undefined ? {} : { status }),
          ...(quantity === undefined ? {} : { quantity }),
          ...(value === undefined ? {} : { value }),
          ...(notes === undefined ? {} : { notes }),
          fields: { ...existing.fields, ...fieldsById(view.collection, fields ?? {}) },
        };
        const { item } = await call<{ item: Item }>(api, `/collections/${collectionId}/items/${itemId}`, { method: 'PUT', body: input });
        return describeItem(view, imageBaseUrl)(item);
      }),
  );

  server.registerTool(
    'set_item_photo',
    {
      title: 'Set an item photo',
      description:
        'Uploads a photo to an item, from an https link to the picture or from base64 image data (PNG, JPEG, WebP or GIF). ' +
        'Base64 data must stay under about 350 KB; use imageUrl for bigger pictures. ' +
        'With slot main (the default) it replaces the item’s main photo; with slot extra it is added after its other photos, or becomes the main photo of an item with none. ' +
        'Each upload counts toward the plan’s uploaded photos and uploads per hour.',
      inputSchema: {
        collectionId: collectionIdArg,
        itemId: itemIdArg,
        imageUrl: z.url({ protocol: /^https$/ }).optional().describe('https link to the picture itself, not to a page that shows it.'),
        imageBase64: z.base64().optional().describe('The picture file as base64, without a data: prefix.'),
        slot: z.enum(['main', 'extra']).default('main'),
      },
    },
    ({ collectionId, itemId, imageUrl, imageBase64, slot }) =>
      run(async () => {
        if ((imageUrl === undefined) === (imageBase64 === undefined)) throw new ToolError('Give exactly one of imageUrl or imageBase64.');
        const view = await getView(api, collectionId);
        const existing = view.items.find((i) => i.id === itemId);
        if (existing === undefined) throw new ToolError('Item not found in that collection. Call list_items to see its items.');
        const { imageKey } = await call<{ imageKey: string }>(api, `/collections/${collectionId}/images/direct`, {
          method: 'POST',
          body: imageUrl === undefined ? { data: imageBase64 } : { url: imageUrl },
        });
        const input: ItemInput =
          slot === 'main' || existing.imageKey === null
            ? { ...toInput(existing), imageKey }
            : { ...toInput(existing), moreImageKeys: [...existing.moreImageKeys, imageKey] };
        const { item } = await call<{ item: Item }>(api, `/collections/${collectionId}/items/${itemId}`, { method: 'PUT', body: input });
        return describeItem(view, imageBaseUrl)(item);
      }),
  );

  server.registerTool(
    'set_items_status',
    {
      title: 'Set the status of several items',
      description: 'Sets one status on up to 2000 items at once.',
      inputSchema: { collectionId: collectionIdArg, itemIds: z.array(z.string()).min(1).max(2000), status: statusArg },
      annotations: { idempotentHint: true },
    },
    ({ collectionId, itemIds, status }) =>
      run(async () => {
        await call(api, `/collections/${collectionId}/items/bulk`, { method: 'POST', body: { action: 'setStatus', itemIds, status } });
        return { updated: itemIds.length, status };
      }),
  );

  server.registerTool(
    'rank_wishlist',
    {
      title: 'Rank the wish list',
      description:
        'Orders wish list items by how much they are wanted. Give item ids most wanted first; wish list items left out ' +
        'keep their current order after the ones given.',
      inputSchema: { collectionId: collectionIdArg, itemIds: z.array(z.string()).min(1).max(WISHLIST_RANK_MAX) },
      annotations: { idempotentHint: true },
    },
    ({ collectionId, itemIds }) =>
      run(async () => {
        const view = await getView(api, collectionId);
        const current = rankWishlist(view.items, view.wishlistOrder);
        const wished = new Set(current.map((i) => i.id));
        const notWished = itemIds.filter((id) => !wished.has(id));
        if (notWished.length > 0) throw new ToolError(`These ids are not on the wish list: ${notWished.join(', ')}. Call list_items with status wishlist.`);
        const given = new Set(itemIds);
        const order = [...given, ...current.map((i) => i.id).filter((id) => !given.has(id))];
        await call(api, `/collections/${collectionId}/wishlist`, { method: 'PUT', body: { itemIds: order } });
        const byId = new Map(current.map((i) => [i.id, i]));
        return { wishlist: order.map((id, index) => ({ rank: index + 1, id, name: byId.get(id)?.name ?? '' })) };
      }),
  );

  server.registerTool(
    'delete_item',
    {
      title: 'Delete an item',
      description: 'Deletes an item and its value history from a collection. This cannot be undone.',
      inputSchema: { collectionId: collectionIdArg, itemId: itemIdArg },
      annotations: { destructiveHint: true },
    },
    ({ collectionId, itemId }) =>
      run(async () => {
        await call(api, `/collections/${collectionId}/items/${itemId}`, { method: 'DELETE' });
        return { deleted: itemId };
      }),
  );

  server.registerTool(
    'get_value_history',
    {
      title: 'Get value history',
      description:
        'Returns how value changed over time: for one item when itemId is given, otherwise the total value of the items owned now, one point per day it changed.',
      inputSchema: { collectionId: collectionIdArg, itemId: itemIdArg.optional() },
      annotations: { readOnlyHint: true },
    },
    ({ collectionId, itemId }) =>
      run(async () => {
        const [view, { points }] = await Promise.all([
          getView(api, collectionId),
          call<{ points: ValuePoint[] }>(api, `/collections/${collectionId}/value-history`),
        ]);
        if (itemId !== undefined) return { currency: view.currency, history: itemHistory(points, itemId).map(({ at, value }) => ({ at, value })) };
        const owned = new Set(view.items.filter((i) => i.status === 'owned').map((i) => i.id));
        return { currency: view.currency, history: totalHistory(points, owned) };
      }),
  );

  server.registerTool(
    'create_collection',
    {
      title: 'Create a collection',
      description: 'Creates an empty collection. It is private unless visibility is unlisted (anyone with the link) or public (also listed on the browse page).',
      inputSchema: {
        name: z.string().min(1).max(120),
        description: z.string().max(2000).optional(),
        visibility: VisibilitySchema.optional(),
      },
    },
    ({ name, description, visibility }) =>
      run(async () => {
        const { collection } = await call<{ collection: Collection }>(api, '/collections', {
          method: 'POST',
          body: { name, description: description ?? '', visibility: visibility ?? 'private' },
        });
        return { id: collection.id, name: collection.name, visibility: collection.visibility };
      }),
  );

  server.registerTool(
    'get_plan_usage',
    {
      title: 'Plan and usage',
      description:
        'Shows the account’s plan (Free or Pro), its limits on collections, items per collection, uploaded photos, ' +
        'upload size and uploads per hour, and how much of each is used.',
      annotations: { readOnlyHint: true },
    },
    () => run(() => call(api, '/account')),
  );

  server.registerTool(
    'list_lookups',
    {
      title: 'List lookups',
      description:
        'Lists the catalogs a collection can be filled from, with how many entries each holds and the credit to show for its data. ' +
        'suggestLookupUrl opens the feedback form for asking for a new lookup.',
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const { lookups } = await call<{ lookups: Lookup[] }>(api, '/lookups');
        return {
          lookups: lookups.map(({ id, name, description, entryCount, credit }) => ({
            id,
            name,
            description,
            entryCount,
            credit: `${credit.covers} from ${credit.sourceName} (${credit.sourceUrl}), used under ${credit.licenseName} (${credit.licenseUrl}). ${credit.notice}`,
          })),
          suggestLookupUrl: `${process.env.WEB_ORIGIN}${LOOKUP_SUGGESTION_PATH}`,
        };
      }),
  );

  server.registerTool(
    'fill_from_lookup',
    {
      title: 'Fill a collection from a lookup',
      description:
        'Adds every lookup entry the collection does not have yet, as items marked not searching for. Filters narrow it, for example {"generation": ["G1"]}.',
      inputSchema: {
        collectionId: collectionIdArg,
        lookupId: z.enum(LOOKUP_IDS),
        filters: z.record(z.string(), z.array(z.string())).optional(),
      },
    },
    ({ collectionId, lookupId, filters }) =>
      run(() => call<LookupResult>(api, `/collections/${collectionId}/lookups/${lookupId}`, { method: 'POST', body: { filters: filters ?? {} } })),
  );

  return server;
}
