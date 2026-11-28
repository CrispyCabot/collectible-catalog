import {
  DEFAULT_THEME,
  STATUSES,
  STATUS_LABELS,
  formatMoney,
  type CollectibleStatus,
  type Item,
  type ItemSort,
} from '@cc/shared';
import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { useBulkItems, useCollectionView, useSaveItem, useSettings } from '../api/queries.js';
import { useAuth } from '../auth/AuthProvider.js';
import { CollectionSettingsDialog } from '../components/CollectionSettingsDialog.js';
import { ItemCard } from '../components/ItemCard.js';
import { ItemDetails } from '../components/ItemDetails.js';
import { ItemEditor } from '../components/ItemEditor.js';
import { LookupDialog } from '../components/LookupDialog.js';
import { usePageTheme } from '../theme/ThemeContext.js';

const PAGE_SIZE = 120;
const STATUS_ORDER: Record<CollectibleStatus, number> = { owned: 0, wishlist: 1, notSearching: 2 };
const SORT_LABELS: Record<ItemSort, string> = { name: 'Name', newest: 'Newest', value: 'Value', status: 'Status' };

function compare(sort: ItemSort): (a: Item, b: Item) => number {
  const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, undefined, { numeric: true });
  if (sort === 'newest') return (a, b) => b.createdAt.localeCompare(a.createdAt);
  if (sort === 'value') return (a, b) => (b.value ?? -1) - (a.value ?? -1) || byName(a, b);
  if (sort === 'status') return (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || byName(a, b);
  return byName;
}

type Dialog = { kind: 'item'; item: Item | null } | { kind: 'settings' } | { kind: 'lookup' } | null;

export function CollectionPage() {
  const { id = '' } = useParams();
  const view = useCollectionView(id);
  const settings = useSettings();
  const { status: authStatus } = useAuth();
  const saveItem = useSaveItem(id);
  const bulk = useBulkItems(id);

  const [dialog, setDialog] = useState<Dialog>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CollectibleStatus | 'all'>('all');
  const [fieldFilters, setFieldFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<ItemSort>('name');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  usePageTheme(view.data?.collection.theme);

  const data = view.data;
  const items = data?.items;
  const counts = useMemo(() => {
    const result: Record<CollectibleStatus, number> = { owned: 0, wishlist: 0, notSearching: 0 };
    let ownedValue = 0;
    for (const item of items ?? []) {
      result[item.status] += 1;
      if (item.status === 'owned') ownedValue += item.value ?? 0;
    }
    return { ...result, ownedValue };
  }, [items]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (items ?? [])
      .filter((item) => statusFilter === 'all' || item.status === statusFilter)
      .filter((item) => Object.entries(fieldFilters).every(([fieldId, v]) => v === '' || item.fields[fieldId] === v))
      .filter(
        (item) =>
          needle === '' ||
          item.name.toLowerCase().includes(needle) ||
          Object.values(item.fields).some((v) => typeof v === 'string' && v.toLowerCase().includes(needle)),
      )
      .sort(compare(sort));
  }, [items, statusFilter, fieldFilters, search, sort]);

  if (view.isPending) return <p className="notice">Loading…</p>;
  if (view.isError || data === undefined) {
    return (
      <main className="page">
        <p className="error">{authStatus === 'signed-out' ? 'This collection is private or does not exist.' : view.error?.message}</p>
      </main>
    );
  }

  const { collection, isOwner, currency } = data;
  const enumFields = collection.fields.filter((f) => f.type === 'enum');

  function toggle(itemId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  function bulkStatus(status: CollectibleStatus) {
    bulk.mutate({ action: 'setStatus', itemIds: [...selected], status }, { onSuccess: () => setSelected(new Set()) });
  }

  function quickStatus(item: Item, status: CollectibleStatus) {
    const { id: itemId, source: _source, createdAt: _c, updatedAt: _u, ...input } = item;
    saveItem.mutate({ id: itemId, input: { ...input, status } });
  }

  return (
    <main className="page">
      <section className="collection-header">
        <div>
          <h1>{collection.name}</h1>
          {collection.description !== '' && <p className="collection-header__description">{collection.description}</p>}
          <p className="muted">
            {collection.visibility === 'public' ? 'Public' : 'Private'}
            {!isOwner && data.ownerName !== '' && ` · Collected by ${data.ownerName}`}
          </p>
        </div>
        <div className="stats">
          {STATUSES.map((s) => (
            <div key={s} className={`stat stat--${s}`}>
              <strong>{counts[s]}</strong>
              <span>{STATUS_LABELS[s]}</span>
            </div>
          ))}
          {collection.showValue && counts.ownedValue > 0 && (
            <div className="stat">
              <strong>{formatMoney(counts.ownedValue, currency)}</strong>
              <span>Owned value</span>
            </div>
          )}
        </div>
      </section>

      {isOwner && (
        <div className="toolbar">
          <button type="button" className="btn btn--primary" onClick={() => setDialog({ kind: 'item', item: null })}>
            Add item
          </button>
          <button type="button" className="btn" onClick={() => setDialog({ kind: 'lookup' })}>
            Fill from a lookup
          </button>
          <button
            type="button"
            className={selecting ? 'btn btn--active' : 'btn'}
            onClick={() => {
              setSelecting(!selecting);
              setSelected(new Set());
            }}
          >
            {selecting ? 'Done selecting' : 'Select'}
          </button>
          {collection.visibility === 'public' && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                void navigator.clipboard.writeText(window.location.href).then(() => setCopied(true));
              }}
            >
              {copied ? 'Link copied' : 'Copy share link'}
            </button>
          )}
          <span className="toolbar__spacer" />
          <button type="button" className="btn btn--ghost" onClick={() => setDialog({ kind: 'settings' })}>
            Settings
          </button>
        </div>
      )}

      <div className="filters">
        <input
          type="search"
          className="filters__search"
          placeholder="Search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setLimit(PAGE_SIZE);
          }}
        />
        <div className="chips" role="group" aria-label="Status">
          {(['all', ...STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={statusFilter === s ? 'chip chip--active' : 'chip'}
              onClick={() => {
                setStatusFilter(s);
                setLimit(PAGE_SIZE);
              }}
            >
              {s === 'all' ? `All ${items?.length ?? 0}` : `${STATUS_LABELS[s]} ${counts[s]}`}
            </button>
          ))}
        </div>
        {enumFields.map((field) => (
          <select
            key={field.id}
            aria-label={field.name}
            value={fieldFilters[field.id] ?? ''}
            onChange={(e) => setFieldFilters({ ...fieldFilters, [field.id]: e.target.value })}
          >
            <option value="">Any {field.name}</option>
            {field.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ))}
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as ItemSort)}>
          {(Object.keys(SORT_LABELS) as ItemSort[]).map((s) => (
            <option key={s} value={s}>
              Sort by {SORT_LABELS[s].toLowerCase()}
            </option>
          ))}
        </select>
      </div>

      {selecting && (
        <div className="bulk-bar card">
          <span>{selected.size} selected</span>
          <button type="button" className="btn btn--small btn--ghost" onClick={() => setSelected(new Set(visible.map((i) => i.id)))}>
            Select all {visible.length} shown
          </button>
          <span className="toolbar__spacer" />
          {STATUSES.map((s) => (
            <button key={s} type="button" className="btn btn--small" disabled={selected.size === 0 || bulk.isPending} onClick={() => bulkStatus(s)}>
              Mark {STATUS_LABELS[s].toLowerCase()}
            </button>
          ))}
          <button
            type="button"
            className="btn btn--small btn--danger"
            disabled={selected.size === 0 || bulk.isPending}
            onClick={() => {
              if (window.confirm(`Delete ${selected.size} items?`)) {
                bulk.mutate({ action: 'delete', itemIds: [...selected] }, { onSuccess: () => setSelected(new Set()) });
              }
            }}
          >
            Delete
          </button>
        </div>
      )}
      {(bulk.isError || saveItem.isError) && <p className="error">{(bulk.error ?? saveItem.error)?.message}</p>}

      {items?.length === 0 ? (
        <div className="empty card">
          <p>No items yet.</p>
          {isOwner && <p className="muted">Add one by hand, or fill the collection from a lookup and mark what you own.</p>}
        </div>
      ) : visible.length === 0 ? (
        <p className="muted">Nothing matches these filters.</p>
      ) : (
        <div className="item-grid">
          {visible.slice(0, limit).map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              currency={currency}
              showValue={collection.showValue}
              selecting={selecting}
              selected={selected.has(item.id)}
              onToggle={() => toggle(item.id)}
              onOpen={() => setDialog({ kind: 'item', item })}
              onStatus={isOwner ? (s) => quickStatus(item, s) : null}
            />
          ))}
        </div>
      )}
      {visible.length > limit && (
        <button type="button" className="btn show-more" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Show more ({visible.length - limit} left)
        </button>
      )}

      {dialog?.kind === 'item' &&
        (isOwner ? (
          <ItemEditor collection={collection} item={dialog.item} currency={currency} onClose={() => setDialog(null)} />
        ) : (
          dialog.item !== null && (
            <ItemDetails collection={collection} item={dialog.item} currency={currency} onClose={() => setDialog(null)} />
          )
        ))}
      {dialog?.kind === 'settings' && (
        <CollectionSettingsDialog
          collection={collection}
          accountTheme={settings.data?.theme ?? DEFAULT_THEME}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'lookup' && <LookupDialog collectionId={collection.id} onClose={() => setDialog(null)} />}
    </main>
  );
}
