import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCollections, useCreateCollection } from '../api/queries.js';
import { CollectionCard } from '../components/CollectionCard.js';

export function Collections() {
  const collections = useCollections();
  const create = useCreateCollection();
  const navigate = useNavigate();
  const [name, setName] = useState('');

  return (
    <main className="page">
      <h1>Your collections</h1>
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
    </main>
  );
}
