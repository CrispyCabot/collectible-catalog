import type { Lookup } from '@cc/shared';
import { useState } from 'react';
import { useLookupFacets, useLookups, useRunLookup } from '../api/queries.js';
import { Dialog } from './Dialog.js';
import { LookupCredit } from './LookupCredit.js';
import { SuggestLookupLink } from './SuggestLookupLink.js';

const FACET_LABELS: Record<string, string> = { generation: 'Generation', character: 'Character', line: 'Line', year: 'Year' };

function LookupRunner({ lookup, collectionId, onDone }: { lookup: Lookup; collectionId: string; onDone: () => void }) {
  const facets = useLookupFacets(lookup.id, lookup.entryCount > 0);
  const run = useRunLookup(collectionId);
  const [filters, setFilters] = useState<Record<string, string[]>>({});

  const toggle = (key: string, value: string) =>
    setFilters((f) => {
      const current = f[key] ?? [];
      return { ...f, [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] };
    });

  const filtered = Object.values(filters).some((v) => v.length > 0);

  return (
    <div className="stack">
      <p>{lookup.description}</p>
      <LookupCredit lookupId={lookup.id} full />
      <p className="muted">
        {lookup.entryCount} entries from{' '}
        <a href={lookup.sourceUrl} target="_blank" rel="noreferrer noopener">
          {lookup.sourceName}
        </a>
        {lookup.refreshedAt !== null && `, refreshed ${new Date(lookup.refreshedAt).toLocaleDateString()}`}.
      </p>

      {lookup.refreshing && <p className="notice">The catalog is refreshing from the source. This can take a while.</p>}
      {lookup.entryCount === 0 && !lookup.refreshing && (
        <p className="notice">The catalog has not been loaded yet. An admin can load it from the admin page.</p>
      )}

      {facets.data !== undefined &&
        Object.entries(facets.data)
          .filter(([, values]) => Object.keys(values).length > 0)
          .map(([key, values]) => (
            <details key={key} className="facet" open={key === 'generation'}>
              <summary>
                {FACET_LABELS[key] ?? key}
                {(filters[key]?.length ?? 0) > 0 && <span className="chip">{filters[key]!.length} chosen</span>}
              </summary>
              <div className="facet__options">
                {Object.entries(values)
                  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
                  .map(([value, count]) => (
                    <label key={value} className="facet__option">
                      <input type="checkbox" checked={filters[key]?.includes(value) ?? false} onChange={() => toggle(key, value)} />
                      {value} <span className="muted">{count}</span>
                    </label>
                  ))}
              </div>
            </details>
          ))}

      <p className="muted">
        Matching entries are added with the status Not searching for. Entries already in this collection are skipped, and the
        lookup's details are filled into text fields that are created when missing.
      </p>
      {run.isSuccess && (
        <p className="notice">
          Added {run.data.added} items{run.data.skipped > 0 && `, skipped ${run.data.skipped} already here`}.
        </p>
      )}
      {run.isError && <p className="error">{run.error.message}</p>}

      <div className="actions">
        <SuggestLookupLink />
        <span className="actions__spacer" />
        {run.isSuccess ? (
          <button type="button" className="btn btn--primary" onClick={onDone}>
            Done
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            disabled={run.isPending || lookup.entryCount === 0}
            onClick={() => run.mutate({ lookupId: lookup.id, filters })}
          >
            {run.isPending ? 'Adding…' : filtered ? 'Add matching items' : `Add all ${lookup.entryCount} items`}
          </button>
        )}
      </div>
    </div>
  );
}

export function LookupDialog({ collectionId, onClose }: { collectionId: string; onClose: () => void }) {
  const lookups = useLookups();
  const [chosen, setChosen] = useState<string | null>(null);
  const lookup = lookups.data?.find((l) => l.id === chosen) ?? (lookups.data?.length === 1 ? lookups.data[0] : undefined);

  return (
    <Dialog title={lookup === undefined ? 'Fill from a lookup' : lookup.name} onClose={onClose} wide>
      {lookups.isPending && <p className="notice">Loading…</p>}
      {lookup === undefined ? (
        <div className="stack">
          {lookups.data?.map((l) => (
            <button key={l.id} type="button" className="card lookup-choice" onClick={() => setChosen(l.id)}>
              <strong>{l.name}</strong>
              <span className="muted">{l.description}</span>
            </button>
          ))}
          <div className="actions">
            <SuggestLookupLink />
          </div>
        </div>
      ) : (
        <LookupRunner lookup={lookup} collectionId={collectionId} onDone={onClose} />
      )}
    </Dialog>
  );
}
