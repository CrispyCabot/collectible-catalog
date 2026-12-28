import type {
  AccountSettings,
  AccountSummary,
  BulkItems,
  Collection,
  CollectionSummary,
  CollectionView,
  CreateCollectionInput,
  FeedbackRequest,
  Item,
  ItemInput,
  Lookup,
  LookupId,
  LookupResult,
  PublicCollectionSummary,
  UpdateCollection,
  ValuePoint,
  FreeLimitReport,
  ImportItem,
  LookupEntry,
} from '@cc/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider.js';
import {
  addLocalPhoto,
  bulkLocalItems,
  createLocalCollection,
  deleteLocalCollection,
  deleteLocalItem,
  importLocalItems,
  localAccountSummary,
  localCollectionIds,
  localCollections,
  localSettings,
  localValueHistory,
  localView,
  runLocalLookup,
  saveLocalItem,
  saveLocalSettings,
  saveLocalWishlist,
  updateLocalCollection,
} from '../local/deviceCatalog.js';
import { apiFetch, json } from './client.js';
import type { DataMode } from './DataMode.js';

const IMPORT_BATCH = 500;
/** Under the import route's 5 MB body limit, which value history can approach before the item count does. */
const IMPORT_BATCH_BYTES = 4_000_000;

export const queryKeys = {
  settings: ['settings'] as const,
  account: ['account'] as const,
  collections: ['collections'] as const,
  collectionList: ['collections', 'list'] as const,
  collection: (id: string) => ['collections', id] as const,
  publicCollections: ['public'] as const,
  me: ['me'] as const,
  lookups: ['lookups'] as const,
  adminLookups: ['admin', 'lookups'] as const,
  adminFreeLimits: ['admin', 'free-limits'] as const,
  facets: (id: LookupId) => ['lookups', id, 'facets'] as const,
};

function required(token: string | null): string {
  if (token === null) throw new Error('Not signed in');
  return token;
}

/** Signed out, collections live on this device; signed in, in the account. */
export function useDataMode(): { mode: DataMode; accessToken: string | null } {
  const { status, accessToken } = useAuth();
  return { mode: status === 'loading' ? 'loading' : accessToken === null ? 'local' : 'account', accessToken };
}

/** A collection kept on this device, as opposed to someone's shared collection opened while signed out. */
function isLocalCollection(mode: DataMode, id: string): boolean {
  return mode === 'local' && localCollectionIds().includes(id);
}

export function useSettings() {
  const { mode, accessToken } = useDataMode();
  return useQuery({
    queryKey: [...queryKeys.settings, mode],
    enabled: mode !== 'loading',
    queryFn: async () =>
      mode === 'local' ? localSettings() : (await apiFetch<{ settings: AccountSettings }>('/settings', accessToken)).settings,
  });
}

export function useSaveSettings() {
  const { mode, accessToken } = useDataMode();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (settings: AccountSettings) =>
      mode === 'local'
        ? saveLocalSettings(settings)
        : (await apiFetch<{ settings: AccountSettings }>('/settings', required(accessToken), json('PUT', settings))).settings,
    onSuccess: (settings) => {
      qc.setQueryData([...queryKeys.settings, mode], settings);
      void qc.invalidateQueries({ queryKey: queryKeys.collections });
    },
  });
}

export function useCollections() {
  const { mode, accessToken } = useDataMode();
  return useQuery({
    queryKey: [...queryKeys.collectionList, mode],
    enabled: mode !== 'loading',
    queryFn: async () =>
      mode === 'local' ? localCollections() : (await apiFetch<{ collections: CollectionSummary[] }>('/collections', accessToken)).collections,
  });
}

export function useCreateCollection() {
  const { mode, accessToken } = useDataMode();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateCollectionInput) =>
      mode === 'local'
        ? createLocalCollection(input)
        : (await apiFetch<{ collection: Collection }>('/collections', required(accessToken), json('POST', input))).collection,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.collections });
      void qc.invalidateQueries({ queryKey: queryKeys.account });
    },
  });
}

function viewScope(mode: DataMode, id: string): string {
  return isLocalCollection(mode, id) ? 'local' : mode === 'account' ? 'auth' : 'anon';
}

export function useCollectionView(id: string) {
  const { mode, accessToken } = useDataMode();
  const local = isLocalCollection(mode, id);
  return useQuery({
    queryKey: [...queryKeys.collection(id), viewScope(mode, id)],
    enabled: mode !== 'loading' && id !== '',
    queryFn: async () => (local ? localView(id) : apiFetch<CollectionView>(`/collections/${id}`, accessToken)),
  });
}

export function useValueHistory(id: string, enabled: boolean) {
  const { mode, accessToken } = useDataMode();
  const local = isLocalCollection(mode, id);
  return useQuery({
    queryKey: [...queryKeys.collection(id), 'values', viewScope(mode, id)],
    enabled: enabled && mode !== 'loading' && id !== '',
    queryFn: async () =>
      local ? localValueHistory(id) : (await apiFetch<{ points: ValuePoint[] }>(`/collections/${id}/value-history`, accessToken)).points,
  });
}

function useInvalidateCollection(id: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: queryKeys.collection(id) });
    void qc.invalidateQueries({ queryKey: queryKeys.collectionList });
    void qc.invalidateQueries({ queryKey: queryKeys.account });
  };
}

export function useUpdateCollection(id: string) {
  const { mode, accessToken } = useDataMode();
  const invalidate = useInvalidateCollection(id);
  return useMutation({
    mutationFn: async (changes: UpdateCollection) =>
      mode === 'local'
        ? updateLocalCollection(id, changes)
        : (await apiFetch<{ collection: Collection }>(`/collections/${id}`, required(accessToken), json('PATCH', changes))).collection,
    onSettled: invalidate,
  });
}

export function useDeleteCollection() {
  const { mode, accessToken } = useDataMode();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      mode === 'local' ? deleteLocalCollection(id) : apiFetch<void>(`/collections/${id}`, required(accessToken), { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.collections });
      void qc.invalidateQueries({ queryKey: queryKeys.account });
    },
  });
}

export function useSaveItem(collectionId: string) {
  const { mode, accessToken } = useDataMode();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: ItemInput }) => {
      if (mode === 'local') return saveLocalItem(collectionId, id, input);
      const path = `/collections/${collectionId}/items${id === null ? '' : `/${id}`}`;
      return (await apiFetch<{ item: Item }>(path, required(accessToken), json(id === null ? 'POST' : 'PUT', input))).item;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteItem(collectionId: string) {
  const { mode, accessToken } = useDataMode();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: (itemId: string) =>
      mode === 'local'
        ? deleteLocalItem(collectionId, itemId)
        : apiFetch<void>(`/collections/${collectionId}/items/${itemId}`, required(accessToken), { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export function useBulkItems(collectionId: string) {
  const { mode, accessToken } = useDataMode();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: async (body: BulkItems) =>
      mode === 'local'
        ? { items: await bulkLocalItems(collectionId, body) }
        : apiFetch<{ items: Item[] }>(`/collections/${collectionId}/items/bulk`, required(accessToken), json('POST', body)),
    onSuccess: invalidate,
  });
}

export function useSaveWishlistOrder(collectionId: string) {
  const { mode, accessToken } = useDataMode();
  const qc = useQueryClient();
  const invalidate = useInvalidateCollection(collectionId);
  const viewKey = [...queryKeys.collection(collectionId), viewScope(mode, collectionId)];
  return useMutation({
    mutationKey: ['wishlist', collectionId],
    scope: { id: `wishlist-${collectionId}` },
    mutationFn: async (itemIds: string[]) =>
      mode === 'local'
        ? { itemIds: await saveLocalWishlist(collectionId, itemIds) }
        : apiFetch<{ itemIds: string[] }>(`/collections/${collectionId}/wishlist`, required(accessToken), json('PUT', { itemIds })),
    onMutate: async (itemIds) => {
      await qc.cancelQueries({ queryKey: viewKey, exact: true });
      const previous = qc.getQueryData<CollectionView>(viewKey);
      if (previous !== undefined) qc.setQueryData<CollectionView>(viewKey, { ...previous, wishlistOrder: itemIds });
      return { previous };
    },
    onError: (_err, _ids, context) => {
      if (context?.previous !== undefined) qc.setQueryData(viewKey, context.previous);
    },
    onSettled: () => {
      if (qc.isMutating({ mutationKey: ['wishlist', collectionId] }) === 1) invalidate();
    },
  });
}

function importBatches(items: ImportItem[]): ImportItem[][] {
  const batches: ImportItem[][] = [];
  let batch: ImportItem[] = [];
  let bytes = 0;
  for (const item of items) {
    const size = JSON.stringify(item).length;
    if (batch.length === IMPORT_BATCH || (batch.length > 0 && bytes + size > IMPORT_BATCH_BYTES)) {
      batches.push(batch);
      batch = [];
      bytes = 0;
    }
    batch.push(item);
    bytes += size;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

/** Ids of the new items in the order given. */
export async function importItemsToAccount(token: string, collectionId: string, items: ImportItem[]): Promise<string[]> {
  const ids: string[] = [];
  for (const batch of importBatches(items)) {
    ids.push(...(await apiFetch<{ itemIds: string[] }>(`/collections/${collectionId}/items/import`, token, json('POST', { items: batch }))).itemIds);
  }
  return ids;
}

export function useImportItems(collectionId: string) {
  const { mode, accessToken } = useDataMode();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: async (items: ItemInput[]) =>
      (mode === 'local' ? await importLocalItems(collectionId, items) : await importItemsToAccount(required(accessToken), collectionId, items))
        .length,
    onSettled: invalidate,
  });
}

export function useAccount() {
  const { mode, accessToken } = useDataMode();
  return useQuery({
    queryKey: [...queryKeys.account, mode],
    enabled: mode !== 'loading',
    queryFn: async () => (mode === 'local' ? localAccountSummary() : apiFetch<AccountSummary>('/account', accessToken)),
  });
}

function megabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

export async function uploadImageToAccount(token: string, collectionId: string, file: Blob): Promise<string> {
  const { uploadId, upload, maxBytes } = await apiFetch<{
    uploadId: string;
    upload: { url: string; fields: Record<string, string> };
    maxBytes: number;
  }>(`/collections/${collectionId}/upload-url`, token, json('POST', { contentType: file.type }));
  if (file.size > maxBytes) throw new Error(`Photos can be up to ${megabytes(maxBytes)}.`);
  const form = new FormData();
  for (const [key, value] of Object.entries(upload.fields)) form.append(key, value);
  form.append('file', file);
  const res = await fetch(upload.url, { method: 'POST', body: form });
  if (!res.ok) throw new Error('The photo upload failed');
  return (await apiFetch<{ imageKey: string }>(`/collections/${collectionId}/images`, token, json('POST', { uploadId }))).imageKey;
}

export function useUploadImage(collectionId: string) {
  const { mode, accessToken } = useDataMode();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => (mode === 'local' ? addLocalPhoto(file) : uploadImageToAccount(required(accessToken), collectionId, file)),
    onSettled: () => void qc.invalidateQueries({ queryKey: queryKeys.account }),
  });
}

export function useLookups() {
  return useQuery({
    queryKey: queryKeys.lookups,
    queryFn: async () => (await apiFetch<{ lookups: Lookup[] }>('/lookups', null)).lookups,
  });
}

export function useMe() {
  const { accessToken } = useAuth();
  return useQuery({
    queryKey: queryKeys.me,
    enabled: accessToken !== null,
    staleTime: Infinity,
    queryFn: () => apiFetch<{ sub: string; isAdmin: boolean }>('/me', accessToken),
  });
}

export function useAdminLookups() {
  const { accessToken } = useAuth();
  return useQuery({
    queryKey: queryKeys.adminLookups,
    enabled: accessToken !== null,
    queryFn: async () => (await apiFetch<{ lookups: Lookup[] }>('/admin/lookups', accessToken)).lookups,
    refetchInterval: (query) => (query.state.data?.some((l) => l.refreshing) === true ? 10_000 : false),
  });
}

export function useFreeLimitReport() {
  const { accessToken } = useAuth();
  return useQuery({
    queryKey: queryKeys.adminFreeLimits,
    enabled: accessToken !== null,
    queryFn: async () => (await apiFetch<{ report: FreeLimitReport }>('/admin/free-limits', accessToken)).report,
  });
}

export function useUnpublishCollection(id: string) {
  const { accessToken } = useAuth();
  const invalidate = useInvalidateCollection(id);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<{ collection: Collection }>(`/admin/collections/${id}/unpublish`, required(accessToken), { method: 'POST' }),
    onSettled: () => {
      invalidate();
      void qc.invalidateQueries({ queryKey: queryKeys.publicCollections });
    },
  });
}

export function useLookupFacets(id: LookupId, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.facets(id),
    enabled,
    queryFn: async () => (await apiFetch<{ facets: Record<string, Record<string, number>> }>(`/lookups/${id}/facets`, null)).facets,
  });
}

export function useRefreshLookup() {
  const { accessToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: LookupId) =>
      apiFetch<{ lookup: Lookup }>(`/admin/lookups/${id}/refresh`, required(accessToken), { method: 'POST' }),
    onSuccess: ({ lookup }) => {
      qc.setQueryData<Lookup[]>(queryKeys.adminLookups, (lookups) =>
        lookups?.map((existing) => (existing.id === lookup.id ? lookup : existing)),
      );
      void qc.invalidateQueries({ queryKey: queryKeys.lookups });
    },
  });
}

export function useRunLookup(collectionId: string) {
  const { mode, accessToken } = useDataMode();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: async ({ lookupId, filters }: { lookupId: LookupId; filters: Record<string, string[]> }) => {
      if (mode === 'local') {
        const { entries } = await apiFetch<{ entries: LookupEntry[] }>(`/lookups/${lookupId}/matches`, null, json('POST', { filters }));
        return runLocalLookup(collectionId, lookupId, entries);
      }
      return apiFetch<LookupResult>(`/collections/${collectionId}/lookups/${lookupId}`, required(accessToken), json('POST', { filters }));
    },
    onSuccess: invalidate,
  });
}

export function usePublicCollections() {
  return useInfiniteQuery({
    queryKey: queryKeys.publicCollections,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      apiFetch<{ collections: PublicCollectionSummary[]; cursor: string | null }>(
        `/public/collections${pageParam === null ? '' : `?cursor=${encodeURIComponent(pageParam)}`}`,
        null,
      ),
    getNextPageParam: (last) => last.cursor,
  });
}

export function useSendFeedback() {
  const { accessToken } = useAuth();
  return useMutation({
    mutationFn: (request: FeedbackRequest) => apiFetch<undefined>('/feedback', accessToken, json('POST', request)),
  });
}
