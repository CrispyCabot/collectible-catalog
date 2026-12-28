import {
  AccountSettingsSchema,
  CreateCollectionSchema,
  DEFAULT_SETTINGS,
  ImportItemSchema,
  ItemInputSchema,
  PLAN_FEATURES,
  PLAN_LIMITS,
  ThemeSchema,
  UpdateCollectionSchema,
  cleanFieldValues,
  itemImageKeys,
  lookupEntryItem,
  lookupSourceKey,
  valueChanges,
  withLookupFields,
  type AccountSettings,
  type AccountSummary,
  type BulkItems,
  type Collection,
  type CollectionSummary,
  type CollectionView,
  type CreateCollectionInput,
  type ImportItem,
  type Item,
  type ItemInput,
  type ItemSource,
  type LookupEntry,
  type LookupId,
  type LookupResult,
  type ParsedItemInput,
  type Theme,
  type UpdateCollection,
  type ValuePoint,
} from '@cc/shared';
import { ApiError } from '../api/client.js';
import { clearLocalDb, readCatalog, writeCatalog } from './localDb.js';
import type { LocalCatalog } from './LocalCatalog.js';
import type { LocalCollection } from './LocalCollection.js';
import { forgetLocalPhotos, isLocalPhotoKey, loadLocalPhotos, localPhotoCount, pruneLocalPhotos, storeLocalPhoto } from './localPhotos.js';

export const LOCAL_OWNER_ID = 'device';
export const LOCAL_LIMITS = PLAN_LIMITS.free;
const LOCAL_FEATURES = PLAN_FEATURES.free;

const empty = (): LocalCatalog => ({ settings: DEFAULT_SETTINGS, collections: [] });
let catalog: LocalCatalog = empty();
let persistAsked = false;

export async function loadLocalCatalog(): Promise<void> {
  catalog = (await readCatalog()) ?? empty();
  await loadLocalPhotos();
}

async function save(): Promise<void> {
  await writeCatalog(catalog);
  if (!persistAsked) {
    persistAsked = true;
    void navigator.storage.persist();
  }
}

function limitReached(allowed: number, noun: string, remedy: string): ApiError {
  return new ApiError(429, 'limit_reached', `Without an account, this device keeps ${allowed} ${noun}, the same as the Free plan. ${remedy}`);
}

const notFound = () => new ApiError(404, 'not_found', 'Not found');

function find(id: string): LocalCollection {
  const found = catalog.collections.find((c) => c.collection.id === id);
  if (found === undefined) throw notFound();
  return found;
}

function touch(entry: LocalCollection): void {
  entry.collection = { ...entry.collection, updatedAt: new Date().toISOString() };
}

function usedPhotoKeys(): Set<string> {
  return new Set(catalog.collections.flatMap((c) => c.items.flatMap(itemImageKeys)).filter(isLocalPhotoKey));
}

function newItem(input: ParsedItemInput, source: ItemSource | null): Item {
  const now = new Date().toISOString();
  return { ...input, id: crypto.randomUUID(), source, createdAt: now, updatedAt: now };
}

function assertPhotosPerItem(input: Pick<ParsedItemInput, 'imageKey' | 'moreImageKeys'>, previousCount: number): void {
  const count = itemImageKeys(input).length;
  const allowed = LOCAL_LIMITS.photosPerItem;
  if (count > allowed && count > previousCount) throw limitReached(allowed, 'photo per item', 'Remove a photo to add another.');
}

function dropFromWishlist(entry: LocalCollection, itemIds: string[]): void {
  const gone = new Set(itemIds);
  entry.wishlistOrder = entry.wishlistOrder.filter((id) => !gone.has(id));
}

export function localSnapshot(): LocalCatalog {
  return catalog;
}

export function hasLocalData(): boolean {
  return catalog.collections.length > 0;
}

export function localSettings(): AccountSettings {
  return catalog.settings;
}

export async function saveLocalSettings(settings: AccountSettings): Promise<AccountSettings> {
  catalog.settings = AccountSettingsSchema.parse(settings);
  await save();
  return catalog.settings;
}

function summarize({ collection, items }: LocalCollection): CollectionSummary {
  const cover =
    items.find((i) => i.id === collection.coverItemId && i.imageKey !== null) ??
    items.find((i) => i.status === 'owned' && i.imageKey !== null) ??
    items.find((i) => i.imageKey !== null);
  return {
    id: collection.id,
    name: collection.name,
    description: collection.description,
    visibility: collection.visibility,
    updatedAt: collection.updatedAt,
    itemCount: items.length,
    ownedCount: items.filter((i) => i.status === 'owned').length,
    coverImageKey: cover?.imageKey ?? null,
    theme: collection.theme,
  };
}

export function localCollections(): CollectionSummary[] {
  return catalog.collections.map(summarize);
}

export function localCollectionIds(): string[] {
  return catalog.collections.map((c) => c.collection.id);
}

export function localCollection(id: string): LocalCollection {
  return find(id);
}

export async function createLocalCollection(input: CreateCollectionInput): Promise<Collection> {
  const parsed = CreateCollectionSchema.parse(input);
  if (catalog.collections.length >= LOCAL_LIMITS.collections) {
    throw limitReached(LOCAL_LIMITS.collections, 'collection', 'Delete it to start another, or make a free account.');
  }
  const now = new Date().toISOString();
  const collection: Collection = {
    id: crypto.randomUUID(),
    ownerId: LOCAL_OWNER_ID,
    name: parsed.name,
    description: parsed.description,
    visibility: 'private',
    showValue: true,
    fields: [],
    theme: null,
    coverItemId: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  catalog.collections = [...catalog.collections, { collection, items: [], wishlistOrder: [], valueHistory: [] }];
  await save();
  return collection;
}

export function localView(id: string): CollectionView {
  const { collection, items, wishlistOrder } = find(id);
  return {
    collection,
    items: [...items],
    isOwner: true,
    currency: catalog.settings.currency,
    ownerName: catalog.settings.displayName,
    wishlistOrder: [...wishlistOrder],
  };
}

export function localValueHistory(id: string): ValuePoint[] {
  return [...find(id).valueHistory];
}

const sameTheme = (a: Theme | null, b: Theme) =>
  a !== null && JSON.stringify(ThemeSchema.parse(a)) === JSON.stringify(ThemeSchema.parse(b));

export async function updateLocalCollection(id: string, changes: UpdateCollection): Promise<Collection> {
  const { version, ...parsed } = UpdateCollectionSchema.parse(changes);
  const entry = find(id);
  if (entry.collection.version !== version) {
    throw new ApiError(409, 'version_conflict', 'This collection changed since it was opened. Reload and try again.');
  }
  if (parsed.visibility !== undefined && parsed.visibility !== 'private') {
    throw new ApiError(403, 'account_required', 'Sharing a collection needs a free account.');
  }
  if (parsed.theme !== undefined && parsed.theme !== null && !LOCAL_FEATURES.collectionThemes && !sameTheme(entry.collection.theme, parsed.theme)) {
    throw new ApiError(403, 'pro_required', 'A theme of its own for a collection is part of Pro. Your account theme works on every plan.');
  }
  const defined = Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined));
  entry.collection = { ...entry.collection, ...defined, version: version + 1, updatedAt: new Date().toISOString() };
  await save();
  return entry.collection;
}

export async function deleteLocalCollection(id: string): Promise<void> {
  find(id);
  catalog.collections = catalog.collections.filter((c) => c.collection.id !== id);
  await save();
  await pruneLocalPhotos(usedPhotoKeys());
}

export async function saveLocalItem(collectionId: string, id: string | null, raw: ItemInput): Promise<Item> {
  const entry = find(collectionId);
  const input = ItemInputSchema.parse(raw);
  const fields = cleanFieldValues(entry.collection.fields, input.fields);
  if (id === null) {
    if (entry.items.length >= LOCAL_LIMITS.itemsPerCollection) {
      throw limitReached(LOCAL_LIMITS.itemsPerCollection, 'items per collection', 'Delete an item to add another.');
    }
    assertPhotosPerItem(input, 0);
    const item = newItem({ ...input, fields }, null);
    entry.items = [...entry.items, item];
    entry.valueHistory = [...entry.valueHistory, ...valueChanges(null, item)];
    touch(entry);
    await save();
    return item;
  }
  const existing = entry.items.find((i) => i.id === id);
  if (existing === undefined) throw notFound();
  assertPhotosPerItem(input, itemImageKeys(existing).length);
  const item: Item = { ...existing, ...input, fields, updatedAt: new Date().toISOString() };
  entry.items = entry.items.map((i) => (i.id === id ? item : i));
  entry.valueHistory = [...entry.valueHistory, ...valueChanges(existing, item)];
  if (existing.status === 'wishlist' && item.status !== 'wishlist') dropFromWishlist(entry, [id]);
  touch(entry);
  await save();
  await pruneLocalPhotos(usedPhotoKeys());
  return item;
}

function removeItems(entry: LocalCollection, itemIds: string[]): void {
  const gone = new Set(itemIds);
  entry.items = entry.items.filter((i) => !gone.has(i.id));
  entry.valueHistory = entry.valueHistory.filter((p) => !gone.has(p.itemId));
  dropFromWishlist(entry, itemIds);
}

export async function deleteLocalItem(collectionId: string, itemId: string): Promise<void> {
  const entry = find(collectionId);
  removeItems(entry, [itemId]);
  touch(entry);
  await save();
  await pruneLocalPhotos(usedPhotoKeys());
}

export async function bulkLocalItems(collectionId: string, body: BulkItems): Promise<Item[]> {
  const entry = find(collectionId);
  if (body.action === 'delete') {
    removeItems(entry, body.itemIds);
  } else {
    const wanted = new Set(body.itemIds);
    const now = new Date().toISOString();
    entry.items = entry.items.map((item) => (wanted.has(item.id) && item.status !== body.status ? { ...item, status: body.status, updatedAt: now } : item));
    if (body.status !== 'wishlist') dropFromWishlist(entry, body.itemIds);
  }
  touch(entry);
  await save();
  if (body.action === 'delete') await pruneLocalPhotos(usedPhotoKeys());
  return entry.items;
}

export async function saveLocalWishlist(collectionId: string, itemIds: string[]): Promise<string[]> {
  const entry = find(collectionId);
  const wished = new Set(entry.items.filter((i) => i.status === 'wishlist').map((i) => i.id));
  entry.wishlistOrder = [...new Set(itemIds)].filter((id) => wished.has(id));
  touch(entry);
  await save();
  return entry.wishlistOrder;
}

/** Photos on this device, lookup photos and an account's own uploads from its backup are kept; outside links are dropped. */
function keepablePhoto(key: string): boolean {
  return isLocalPhotoKey(key) || key.startsWith('lookups/') || key.startsWith('uploads/');
}

export async function importLocalItems(collectionId: string, raw: ImportItem[]): Promise<string[]> {
  const entry = find(collectionId);
  if (entry.items.length + raw.length > LOCAL_LIMITS.itemsPerCollection) {
    throw limitReached(LOCAL_LIMITS.itemsPerCollection, 'items per collection', 'Import fewer rows or delete some items first.');
  }
  const imported = raw.map((one) => {
    const { source, createdAt, history, ...input } = ImportItemSchema.parse(one);
    const imageKey = input.imageKey !== null && keepablePhoto(input.imageKey) ? input.imageKey : null;
    const moreImageKeys = input.moreImageKeys.filter(keepablePhoto).slice(0, LOCAL_LIMITS.photosPerItem - (imageKey === null ? 0 : 1));
    const item = newItem({ ...input, imageKey, moreImageKeys, fields: cleanFieldValues(entry.collection.fields, input.fields) }, source);
    const restored = createdAt === null ? item : { ...item, createdAt };
    const points = history.length === 0 ? valueChanges(null, item) : history.map((point) => ({ itemId: item.id, ...point }));
    return { item: restored, points };
  });
  entry.items = [...entry.items, ...imported.map(({ item }) => item)];
  entry.valueHistory = [...entry.valueHistory, ...imported.flatMap(({ points }) => points)];
  touch(entry);
  await save();
  await pruneLocalPhotos(usedPhotoKeys());
  return imported.map(({ item }) => item.id);
}

export async function runLocalLookup(collectionId: string, lookupId: LookupId, matching: LookupEntry[]): Promise<LookupResult> {
  const entry = find(collectionId);
  const existing = new Set(entry.items.flatMap((i) => (i.source === null ? [] : [lookupSourceKey(i.source)])));
  const fresh = matching.filter((e) => !existing.has(lookupSourceKey({ lookupId, sourceId: e.sourceId })));
  const allowed = LOCAL_LIMITS.itemsPerCollection;
  if (entry.items.length + fresh.length > allowed) {
    throw limitReached(
      allowed,
      'items per collection',
      `This would add ${fresh.length} and the collection has ${entry.items.length}. Narrow the filters or delete some items first.`,
    );
  }
  const { fields, idByKey } = withLookupFields(entry.collection.fields, lookupId, () => crypto.randomUUID());
  if (fields.length !== entry.collection.fields.length) {
    entry.collection = { ...entry.collection, fields, version: entry.collection.version + 1 };
  }
  entry.items = [
    ...entry.items,
    ...fresh.map((e) => {
      const { input, source } = lookupEntryItem(lookupId, e, idByKey);
      return newItem(input, source);
    }),
  ];
  touch(entry);
  await save();
  return { added: fresh.length, skipped: matching.length - fresh.length };
}

export function localAccountSummary(): AccountSummary {
  return {
    plan: 'free',
    limits: LOCAL_LIMITS,
    features: LOCAL_FEATURES,
    billing: null,
    usage: { collections: catalog.collections.length, images: localPhotoCount(), uploadsThisHour: 0 },
  };
}

export async function addLocalPhoto(file: Blob): Promise<string> {
  if (localPhotoCount() >= LOCAL_LIMITS.images) {
    throw limitReached(LOCAL_LIMITS.images, 'photos', 'Remove a photo from an item to add another. Lookup photos do not count.');
  }
  if (file.size > LOCAL_LIMITS.uploadBytes) {
    throw new Error(`Photos can be up to ${Math.round(LOCAL_LIMITS.uploadBytes / (1024 * 1024))} MB.`);
  }
  return storeLocalPhoto(file, LOCAL_LIMITS.imageMaxEdgePx);
}

export async function clearLocalData(): Promise<void> {
  await clearLocalDb();
  forgetLocalPhotos();
  catalog = empty();
}
