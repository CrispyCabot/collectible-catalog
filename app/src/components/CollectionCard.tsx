import { VISIBILITY_LABELS, resolveTheme, type CollectionSummary } from '@cc/shared';
import { Link } from 'react-router';
import { imageUrl } from '../config.js';

export function CollectionCard({ collection, owner }: { collection: CollectionSummary; owner?: string }) {
  const tokens = resolveTheme(collection.theme);
  const cover = imageUrl(collection.coverImageKey);
  return (
    <Link to={`/c/${collection.id}`} className="card collection-card" style={{ borderColor: tokens.colors.accent }}>
      <div className="collection-card__cover" style={{ background: tokens.colors.headerBg }}>
        {cover !== null && <img src={cover} alt="" loading="lazy" />}
      </div>
      <div className="collection-card__body">
        <h3>{collection.name}</h3>
        <p className="muted">
          {collection.ownedCount} owned of {collection.itemCount}
          {collection.visibility !== 'private' && ` · ${VISIBILITY_LABELS[collection.visibility]}`}
          {owner !== undefined && owner !== '' && ` · ${owner}`}
        </p>
      </div>
    </Link>
  );
}
