import { formatMoney, type Currency } from '@cc/shared';

const WIDTH = 600;
const HEIGHT = 140;
const PAD = 8;

function formatDay(at: string): string {
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ValueChart({ points, currency, label }: { points: { at: string; value: number }[]; currency: Currency; label: string }) {
  if (points.length < 2) return null;
  const times = points.map((p) => new Date(p.at).getTime());
  const values = points.map((p) => p.value);
  const [t0, t1] = [Math.min(...times), Math.max(...times)];
  const [v0, v1] = [Math.min(...values), Math.max(...values)];
  const x = (t: number) => PAD + ((t - t0) / (t1 - t0 || 1)) * (WIDTH - PAD * 2);
  const y = (v: number) => HEIGHT - PAD - ((v - v0) / (v1 - v0 || 1)) * (HEIGHT - PAD * 2);
  const path = points
    .map((p, i) => {
      const px = x(times[i]!);
      const py = y(p.value);
      if (i === 0) return `M${px},${py}`;
      return `H${px}V${py}`;
    })
    .join('');
  const first = points[0]!;
  const last = points.at(-1)!;
  return (
    <figure className="value-chart">
      <figcaption>
        <span>{label}</span>
        <strong>{formatMoney(last.value, currency)}</strong>
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={label}>
        <path d={path} className="value-chart__line" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="value-chart__axis">
        <span>{formatDay(first.at)}</span>
        <span>
          {formatMoney(v0, currency)} to {formatMoney(v1, currency)}
        </span>
        <span>{formatDay(last.at)}</span>
      </div>
    </figure>
  );
}
