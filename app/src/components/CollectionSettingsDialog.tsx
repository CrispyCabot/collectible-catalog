import { DEFAULT_THEME, type Collection, type CollectionSettings, type Theme, type Visibility } from '@cc/shared';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { isAndroidApp } from '../native.js';
import { useAccount, useDataMode, useDeleteCollection, useUpdateCollection } from '../api/queries.js';
import { usePageTheme } from '../theme/ThemeContext.js';
import { Dialog } from './Dialog.js';
import { FieldsEditor } from './FieldsEditor.js';
import { ThemeEditor } from './ThemeEditor.js';

const TABS = ['General', 'Fields', 'Theme'] as const;

export function CollectionSettingsDialog({
  collection,
  accountTheme,
  onClose,
}: {
  collection: Collection;
  accountTheme: Theme;
  onClose: () => void;
}) {
  const { mode } = useDataMode();
  const update = useUpdateCollection(collection.id);
  const account = useAccount();
  const canTheme = account.data?.features.collectionThemes === true;
  const remove = useDeleteCollection();
  const navigate = useNavigate();
  const [tab, setTab] = useState<(typeof TABS)[number]>('General');
  const [draft, setDraft] = useState<CollectionSettings>({
    name: collection.name,
    description: collection.description,
    visibility: collection.visibility,
    showValue: collection.showValue,
    fields: collection.fields,
    theme: collection.theme,
    coverItemId: collection.coverItemId,
  });
  const patch = (changes: Partial<CollectionSettings>) => setDraft((d) => ({ ...d, ...changes }));
  usePageTheme(draft.theme ?? accountTheme);

  function save() {
    const fields = draft.fields
      .map((f) => ({ ...f, name: f.name.trim() || 'Untitled field' }))
      .map((f) => (f.type === 'enum' ? { ...f, options: [...new Set(f.options.map((o) => o.trim()).filter(Boolean))] } : f));
    update.mutate({ ...draft, fields, version: collection.version }, { onSuccess: onClose });
  }

  return (
    <Dialog title="Collection settings" onClose={onClose} wide>
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'tab tab--active' : 'tab'} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'General' && (
        <div className="stack">
          <label className="field">
            <span>Name</span>
            <input value={draft.name} maxLength={120} onChange={(e) => patch({ name: e.target.value })} />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea rows={3} value={draft.description} maxLength={2000} onChange={(e) => patch({ description: e.target.value })} />
          </label>
          {mode === 'local' ? (
            <p className="muted">
              This collection is kept on this device. <Link to="/sign-in?mode=signup">Make a free account</Link> to share it by link or list it
              publicly.
            </p>
          ) : (
            <label className="field">
              <span>Who can see it</span>
              <select value={draft.visibility} onChange={(e) => patch({ visibility: e.target.value as Visibility })}>
                <option value="private">Private: only you</option>
                <option value="unlisted">Shared by link: anyone with the link, not listed on the browse page</option>
                <option value="public">Public: anyone with the link, and listed on the browse page</option>
              </select>
            </label>
          )}
          <label className="field field--inline">
            <input type="checkbox" checked={draft.showValue} onChange={(e) => patch({ showValue: e.target.checked })} />
            <span>Show the value field</span>
          </label>
          <div className="danger-zone">
            <button
              type="button"
              className="btn btn--danger"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(`Delete ${collection.name} and every item in it? This cannot be undone.`)) {
                  remove.mutate(collection.id, { onSuccess: () => navigate('/collections') });
                }
              }}
            >
              Delete collection
            </button>
          </div>
        </div>
      )}

      {tab === 'Fields' && <FieldsEditor fields={draft.fields} onChange={(fields) => patch({ fields })} />}

      {tab === 'Theme' && (
        <div className="stack">
          <label className="field field--inline">
            <input
              type="checkbox"
              checked={draft.theme !== null}
              disabled={!canTheme && draft.theme === null}
              onChange={(e) => patch({ theme: e.target.checked ? (collection.theme ?? accountTheme ?? DEFAULT_THEME) : null })}
            />
            <span>Give this collection its own theme</span>
          </label>
          {!canTheme && (
            <p className="muted">
              A theme of its own for a collection, shown to everyone who opens it, is part of Pro. Your account theme works on
              every plan.{!isAndroidApp && <> <Link to="/pricing">See Pro</Link></>}
            </p>
          )}
          {draft.theme === null ? (
            <p className="muted">This collection uses your account theme.</p>
          ) : canTheme ? (
            <ThemeEditor theme={draft.theme} onChange={(theme) => patch({ theme })} />
          ) : (
            <p className="muted">This collection keeps the theme it already has. You can turn it off.</p>
          )}
        </div>
      )}

      {update.isError && <p className="error">{update.error.message}</p>}
      <div className="actions">
        <span className="actions__spacer" />
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" disabled={update.isPending || draft.name.trim() === ''} onClick={save}>
          {update.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Dialog>
  );
}
