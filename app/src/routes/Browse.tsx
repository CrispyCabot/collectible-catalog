import { usePublicCollections } from '../api/queries.js';
import { CollectionCard } from '../components/CollectionCard.js';

export function Browse() {
  const query = usePublicCollections();
  const collections = query.data?.pages.flatMap((p) => p.collections) ?? [];

  return (
    <main className="page">
      <h1>Public collections</h1>
      {query.isPending && <p className="notice">Loading…</p>}
      {query.isError && <p className="error">{query.error.message}</p>}
      {query.isSuccess && collections.length === 0 && <p className="muted">Nobody has shared a collection yet.</p>}
      <div className="collection-grid">
        {collections.map((c) => (
          <CollectionCard key={c.id} collection={c} owner={c.ownerName} />
        ))}
      </div>
      {query.hasNextPage && (
        <button type="button" className="btn" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          Show more
        </button>
      )}
    </main>
  );
}
