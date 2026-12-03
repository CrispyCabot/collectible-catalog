import { formatMoney, STATUSES, STATUS_LABELS, type CollectibleStatus, type Currency, type Item } from '@cc/shared';
import { imageUrl } from '../config.js';
import { StatusBadge } from './StatusBadge.js';

export function ItemCard({
  item,
  rank,
  currency,
  showValue,
  selected,
  selecting,
  onOpen,
  onToggle,
  onStatus,
}: {
  item: Item;
  rank: number | null;
  currency: Currency;
  showValue: boolean;
  selected: boolean;
  selecting: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onStatus: ((status: CollectibleStatus) => void) | null;
}) {
  const src = imageUrl(item.imageKey);
  return (
    <article className={`card item-card item-card--${item.status}${selected ? ' item-card--selected' : ''}`}>
      <button type="button" className="item-card__open" onClick={selecting ? onToggle : onOpen}>
        <div className="item-card__image">
          {rank !== null && <span className="item-card__rank">{rank}</span>}
          {src === null ? <span className="item-card__placeholder">{item.name.slice(0, 1)}</span> : <img src={src} alt="" loading="lazy" />}
        </div>
        <div className="item-card__body">
          <h3>{item.name}</h3>
          {item.quantity > 1 && <span className="item-card__quantity">×{item.quantity}</span>}
          {showValue && item.value !== null && <span className="item-card__value">{formatMoney(item.value, currency)}</span>}
        </div>
      </button>
      <div className="item-card__footer">
        {selecting ? (
          <label className="item-card__check">
            <input type="checkbox" checked={selected} onChange={onToggle} /> Selected
          </label>
        ) : onStatus === null ? (
          <StatusBadge status={item.status} />
        ) : (
          <select
            className={`status-select status-select--${item.status}`}
            value={item.status}
            aria-label="Status"
            onChange={(e) => onStatus(e.target.value as CollectibleStatus)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        )}
      </div>
    </article>
  );
}
