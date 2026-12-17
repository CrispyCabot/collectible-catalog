import { formatMoney, itemImageKeys, spareCount, type Collection, type Currency, type Item } from '@cc/shared';
import { useState } from 'react';
import { useValueHistory } from '../api/queries.js';
import { imageUrl } from '../config.js';
import { Dialog } from './Dialog.js';
import { ItemSourceCredit } from './ItemSourceCredit.js';
import { ItemValueHistory } from './ItemValueHistory.js';
import { StatusBadge } from './StatusBadge.js';

export function ItemDetails({
  collection,
  item,
  currency,
  onClose,
}: {
  collection: Collection;
  item: Item;
  currency: Currency;
  onClose: () => void;
}) {
  const photos = itemImageKeys(item);
  const [shown, setShown] = useState(photos[0] ?? null);
  const src = imageUrl(shown);
  const history = useValueHistory(collection.id, collection.showValue);
  const spares = spareCount(item);
  return (
    <Dialog title={item.name} onClose={onClose} wide>
      <div className="item-editor">
        <div className="stack">
          <div className="image-picker__frame image-picker__frame--static">{src === null ? <span>No photo</span> : <img src={src} alt="" />}</div>
          {photos.length > 1 && (
            <ul className="more-photos__list">
              {photos.map((key) => (
                <li key={key} className="more-photos__photo">
                  <button type="button" className="more-photos__pick" aria-pressed={key === shown} onClick={() => setShown(key)}>
                    <img src={imageUrl(key) ?? ''} alt="" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <dl className="details">
          <dt>Status</dt>
          <dd>
            <StatusBadge status={item.status} />
          </dd>
          {item.status === 'owned' && item.quantity !== 1 && (
            <>
              <dt>Owned</dt>
              <dd>
                {item.quantity}
                {spares > 0 && ` (${spares} for trade)`}
              </dd>
            </>
          )}
          {collection.showValue && item.value !== null && (
            <>
              <dt>Value</dt>
              <dd>{formatMoney(item.value, currency)}</dd>
            </>
          )}
          {collection.fields.map((field) => {
            const value = item.fields[field.id];
            if (value === undefined || value === null || value === '') return null;
            return (
              <div key={field.id} className="details__row">
                <dt>{field.name}</dt>
                <dd>{field.type === 'currency' && typeof value === 'number' ? formatMoney(value, currency) : String(value)}</dd>
              </div>
            );
          })}
          {item.notes !== '' && (
            <>
              <dt>Notes</dt>
              <dd className="details__notes">{item.notes}</dd>
            </>
          )}
        </dl>
      </div>
      {collection.showValue && history.data !== undefined && <ItemValueHistory points={history.data} itemId={item.id} currency={currency} />}
      {item.source !== null && <ItemSourceCredit source={item.source} />}
    </Dialog>
  );
}
