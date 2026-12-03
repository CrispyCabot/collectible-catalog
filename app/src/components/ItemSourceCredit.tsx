import { asLookupId, type ItemSource } from '@cc/shared';
import { LookupCredit } from './LookupCredit.js';

export function ItemSourceCredit({ source }: { source: ItemSource }) {
  const lookupId = asLookupId(source.lookupId);
  return (
    <div className="item-source">
      {lookupId !== null && <LookupCredit lookupId={lookupId} />}
      {source.url !== null && (
        <p className="muted">
          <a href={source.url} target="_blank" rel="noreferrer noopener">
            View this entry on the source
          </a>
        </p>
      )}
    </div>
  );
}
