import { ApiError } from '../api/client.js';
import { useAdminLookups, useRefreshLookup } from '../api/queries.js';

export function Admin() {
  const lookups = useAdminLookups();
  const refresh = useRefreshLookup();

  if (lookups.isPending) return <p className="notice">Loading…</p>;
  if (lookups.error instanceof ApiError && lookups.error.status === 403) {
    return (
      <main className="page page--narrow">
        <p className="error">This page is for admins.</p>
      </main>
    );
  }

  return (
    <main className="page page--narrow">
      <h1>Admin</h1>
      <h2>Lookups</h2>
      {lookups.isError && <p className="error">{lookups.error.message}</p>}
      {refresh.isError && <p className="error">{refresh.error.message}</p>}
      <div className="stack">
        {lookups.data?.map((lookup) => (
          <div key={lookup.id} className="card admin-lookup">
            <div>
              <h3>{lookup.name}</h3>
              <p className="muted">
                {lookup.entryCount} entries ·{' '}
                {lookup.refreshing
                  ? 'refreshing now'
                  : lookup.refreshedAt === null
                    ? 'never refreshed'
                    : `refreshed ${new Date(lookup.refreshedAt).toLocaleString()}`}
              </p>
            </div>
            <button
              type="button"
              className="btn btn--primary"
              disabled={lookup.refreshing || refresh.isPending}
              onClick={() => refresh.mutate(lookup.id)}
            >
              {lookup.refreshing ? 'Refreshing…' : 'Refresh from source'}
            </button>
          </div>
        ))}
      </div>
      <p className="muted">
        A refresh reads every page of the source and copies new photos. It runs in the background and can take a while; this
        page updates when it finishes.
      </p>
    </main>
  );
}
