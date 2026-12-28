import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCollections, useCreateCollection, useDataMode } from '../api/queries.js';
import { BackupSection } from '../backup/BackupSection.js';
import { CollectionCard } from '../components/CollectionCard.js';
import { LocalModeNotice } from '../local/LocalModeNotice.js';
import { MoveLocalDataCard } from '../local/MoveLocalDataCard.js';

export function Collections() {
  const { mode, accessToken } = useDataMode();
  const collections = useCollections();
  const create = useCreateCollection();
  const navigate = useNavigate();
  const [name, setName] = useState('');

  if (mode === 'loading') return <p className="notice">Restoring your session…</p>;

  return (
    <main className="page">
      <h1>{mode === 'local' ? 'Your collection' : 'Your collections'}</h1>
      {mode === 'local' && <LocalModeNotice />}
      {accessToken !== null && <MoveLocalDataCard accessToken={accessToken} />}
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() !== '') create.mutate({ name: name.trim() }, { onSuccess: (c) => navigate(`/c/${c.id}`) });
        }}
      >
        <input placeholder="New collection name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="btn btn--primary" disabled={create.isPending || name.trim() === ''}>
          Create collection
        </button>
      </form>
      {create.isError && <p className="error">{create.error.message}</p>}
      {collections.isPending && <p className="notice">Loading…</p>}
      {collections.isSuccess && collections.data.length === 0 && (
        <p className="muted">Start with a collection, for example Monster High dolls or Reds bobbleheads.</p>
      )}
      <div className="collection-grid">
        {collections.data?.map((c) => (
          <CollectionCard key={c.id} collection={c} />
        ))}
      </div>
      {mode === 'local' && <BackupSection />}
    </main>
  );
}
