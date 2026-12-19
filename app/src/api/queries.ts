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
} from '@cc/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider.js';
import { apiFetch, json } from './client.js';

const IMPORT_BATCH = 500;

export const queryKeys = {
  settings: ['settings'] as const,
  account: ['account'] as const,
  collections: ['collections'] as const,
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

export function useSettings() {
  const { accessToken } = useAuth();
  return useQuery({
    queryKey: queryKeys.settings,
    enabled: accessToken !== null,
    queryFn: async () => (await apiFetch<{ settings: AccountSettings }>('/settings', accessToken)).settings,
  });
}

export function useSaveSettings() {
  const { accessToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (settings: AccountSettings) =>
      (await apiFetch<{ settings: AccountSettings }>('/settings', required(accessToken), json('PUT', settings))).settings,
    onSuccess: (settings) => {
      qc.setQueryData(queryKeys.settings, settings);
      void qc.invalidateQueries({ queryKey: queryKeys.collections });
    },
  });
}

export function useCollections() {
  const { accessToken } = useAuth();
  return useQuery({
    queryKey: queryKeys.collections,
    enabled: accessToken !== null,
    queryFn: async () =>
      (await apiFetch<{ collections: CollectionSummary[] }>('/collections', accessToken)).collections,
  });
}

export function useCreateCollection() {
  const { accessToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateCollectionInput) =>
      (await apiFetch<{ collection: Collection }>('/collections', required(accessToken), json('POST', input))).collection,
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.collections }),
  });
}

export function useCollectionView(id: string) {
  const { accessToken, status } = useAuth();
  return useQuery({
    queryKey: [...queryKeys.collection(id), accessToken === null ? 'anon' : 'auth'],
    enabled: status !== 'loading' && id !== '',
    queryFn: () => apiFetch<CollectionView>(`/collections/${id}`, accessToken),
  });
}

export function useValueHistory(id: string, enabled: boolean) {
  const { accessToken, status } = useAuth();
  return useQuery({
    queryKey: [...queryKeys.collection(id), 'values', accessToken === null ? 'anon' : 'auth'],
    enabled: enabled && status !== 'loading' && id !== '',
    queryFn: async () => (await apiFetch<{ points: ValuePoint[] }>(`/collections/${id}/value-history`, accessToken)).points,
  });
}

function useInvalidateCollection(id: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: queryKeys.collection(id) });
    void qc.invalidateQueries({ queryKey: queryKeys.collections, exact: true });
    void qc.invalidateQueries({ queryKey: queryKeys.account });
  };
}

export function useUpdateCollection(id: string) {
  const { accessToken } = useAuth();
  const invalidate = useInvalidateCollection(id);
  return useMutation({
    mutationFn: async (changes: UpdateCollection) =>
      (await apiFetch<{ collection: Collection }>(`/collections/${id}`, required(accessToken), json('PATCH', changes)))
        .collection,
    onSettled: invalidate,
  });
}

export function useDeleteCollection() {
  const { accessToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/collections/${id}`, required(accessToken), { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.collections }),
  });
}

export function useSaveItem(collectionId: string) {
  const { accessToken } = useAuth();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: ItemInput }) => {
      const path = `/collections/${collectionId}/items${id === null ? '' : `/${id}`}`;
      return (await apiFetch<{ item: Item }>(path, required(accessToken), json(id === null ? 'POST' : 'PUT', input))).item;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteItem(collectionId: string) {
  const { accessToken } = useAuth();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: (itemId: string) =>
      apiFetch<void>(`/collections/${collectionId}/items/${itemId}`, required(accessToken), { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export function useBulkItems(collectionId: string) {
  const { accessToken } = useAuth();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: (body: BulkItems) =>
      apiFetch<{ items: Item[] }>(`/collections/${collectionId}/items/bulk`, required(accessToken), json('POST', body)),
    onSuccess: invalidate,
  });
}

export function useSaveWishlistOrder(collectionId: string) {
  const { accessToken } = useAuth();
  const qc = useQueryClient();
  const invalidate = useInvalidateCollection(collectionId);
  const viewKey = [...queryKeys.collection(collectionId), 'auth'];
  return useMutation({
    mutationKey: ['wishlist', collectionId],
    scope: { id: `wishlist-${collectionId}` },
    mutationFn: (itemIds: string[]) =>
      apiFetch<{ itemIds: string[] }>(`/collections/${collectionId}/wishlist`, required(accessToken), json('PUT', { itemIds })),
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

export function useImportItems(collectionId: string) {
  const { accessToken } = useAuth();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: async (items: ItemInput[]) => {
      let imported = 0;
      for (let i = 0; i < items.length; i += IMPORT_BATCH) {
        const body = { items: items.slice(i, i + IMPORT_BATCH) };
        imported += (
          await apiFetch<{ imported: number }>(`/collections/${collectionId}/items/import`, required(accessToken), json('POST', body))
        ).imported;
      }
      return imported;
    },
    onSettled: invalidate,
  });
}

export function useAccount() {
  const { accessToken } = useAuth();
  return useQuery({
    queryKey: queryKeys.account,
    enabled: accessToken !== null,
    queryFn: () => apiFetch<AccountSummary>('/account', accessToken),
  });
}

function megabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

export function useUploadImage(collectionId: string) {
  const { accessToken } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const token = required(accessToken);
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
      const { imageKey } = await apiFetch<{ imageKey: string }>(`/collections/${collectionId}/images`, token, json('POST', { uploadId }));
      return imageKey;
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: queryKeys.account }),
  });
}

export function useLookups() {
  const { accessToken } = useAuth();
  return useQuery({
    queryKey: queryKeys.lookups,
    enabled: accessToken !== null,
    queryFn: async () => (await apiFetch<{ lookups: Lookup[] }>('/lookups', accessToken)).lookups,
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
  const { accessToken } = useAuth();
  return useQuery({
    queryKey: queryKeys.facets(id),
    enabled: accessToken !== null && enabled,
    queryFn: async () =>
      (await apiFetch<{ facets: Record<string, Record<string, number>> }>(`/lookups/${id}/facets`, accessToken)).facets,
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
  const { accessToken } = useAuth();
  const invalidate = useInvalidateCollection(collectionId);
  return useMutation({
    mutationFn: ({ lookupId, filters }: { lookupId: LookupId; filters: Record<string, string[]> }) =>
      apiFetch<LookupResult>(`/collections/${collectionId}/lookups/${lookupId}`, required(accessToken), json('POST', { filters })),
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
