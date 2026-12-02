import type { AccountSummary } from '@cc/shared';

const PLAN_NAMES = { free: 'Free', pro: 'Pro' } as const;

export function PlanCard({ account }: { account: AccountSummary }) {
  const { plan, limits, usage } = account;
  const rows = [
    ['Collections', `${usage.collections} of ${limits.collections}`],
    ['Uploaded photos', `${usage.images} of ${limits.images}`],
    ['Uploads in the last hour', `${usage.uploadsThisHour} of ${limits.uploadsPerHour}`],
    ['Items per collection', `up to ${limits.itemsPerCollection}`],
    ['Largest photo', `${Math.round(limits.uploadBytes / (1024 * 1024))} MB`],
  ];
  return (
    <div className="card stack">
      <p>
        <strong>{PLAN_NAMES[plan]}</strong>
      </p>
      <dl className="plan-usage">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="muted">Photos are resized for the web when uploaded. Lookup photos do not count toward the limit.</p>
    </div>
  );
}
