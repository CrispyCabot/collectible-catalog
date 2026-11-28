import { formatMoney, type Collection, type Currency, type Item } from '@cc/shared';
import { imageUrl } from '../config.js';
import { Dialog } from './Dialog.js';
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
  const src = imageUrl(item.imageKey);
  return (
    <Dialog title={item.name} onClose={onClose} wide>
      <div className="item-editor">
        <div className="image-picker__frame image-picker__frame--static">{src === null ? <span>No photo</span> : <img src={src} alt="" />}</div>
        <dl className="details">
          <dt>Status</dt>
          <dd>
            <StatusBadge status={item.status} />
          </dd>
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
    </Dialog>
  );
}
