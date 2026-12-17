import { ApiError } from '../api/client.js';
import { useAdminLookups, useFreeLimitReport, useRefreshLookup } from '../api/queries.js';
import { formatDuration } from '../duration.js';
import { useNow } from '../useNow.js';

export function Admin() {
  const lookups = useAdminLookups();
  const refresh = useRefreshLookup();
  const freeLimits = useFreeLimitReport();
  const now = useNow(lookups.data?.some((l) => l.refreshing) === true);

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
                  ? `refreshing now${lookup.startedAt === null ? '' : `, running for ${formatDuration(now - Date.parse(lookup.startedAt))}`}`
                  : lookup.refreshedAt === null
                    ? 'never refreshed'
                    : `refreshed ${new Date(lookup.refreshedAt).toLocaleString()}`}
              </p>
              {lookup.lastDurationMs !== null && (
                <p className="muted">Last refresh took {formatDuration(lookup.lastDurationMs)}</p>
              )}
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
      <h2>Free accounts over the free limits</h2>
      {freeLimits.isPending && <p className="muted">Counting…</p>}
      {freeLimits.isError && <p className="error">{freeLimits.error.message}</p>}
      {freeLimits.data && (
        <div className="card stack">
          <dl className="plan-usage">
            <div>
              <dt>Free accounts</dt>
              <dd>{freeLimits.data.freeAccounts}</dd>
            </div>
            <div>
              <dt>Over any limit</dt>
              <dd>{freeLimits.data.overAny}</dd>
            </div>
            <div>
              <dt>More than 1 collection</dt>
              <dd>{freeLimits.data.overCollections}</dd>
            </div>
            <div>
              <dt>More than 10 uploaded photos</dt>
              <dd>{freeLimits.data.overImages}</dd>
            </div>
            <div>
              <dt>A collection with its own theme</dt>
              <dd>{freeLimits.data.withCollectionThemes}</dd>
            </div>
          </dl>
          <p className="muted">
            Nothing of theirs is removed; they can't add past the limits. Your own account and anyone Pro by billing is
            left out; people in the pro group are still counted.
          </p>
        </div>
      )}
    </main>
  );
}
