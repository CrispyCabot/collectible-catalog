import { formatMoney, itemHistory, type Currency, type ValuePoint } from '@cc/shared';
import { ValueChart } from './ValueChart.js';

export function ItemValueHistory({ points, itemId, currency }: { points: ValuePoint[]; itemId: string; currency: Currency }) {
  const history = itemHistory(points, itemId);
  if (history.length === 0) return null;
  const charted = history.map((p) => ({ at: p.at, value: p.value ?? 0 }));
  return (
    <section className="value-history">
      <ValueChart points={charted} currency={currency} label="Value over time" />
      <ul className="value-history__list">
        {[...history].reverse().map((p) => (
          <li key={p.at}>
            <span>{new Date(p.at).toLocaleDateString()}</span>
            <span>{p.value === null ? 'Cleared' : formatMoney(p.value, currency)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
