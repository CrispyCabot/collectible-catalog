import type { AccountSummary } from '@cc/shared';
import { Link } from 'react-router';
import { GoPro } from '../billing/GoPro.js';
import { ManageBilling } from '../billing/ManageBilling.js';
import { isAndroidApp } from '../native.js';

const PLAN_NAMES = { free: 'Free', pro: 'Pro' } as const;

export function PlanCard({ account }: { account: AccountSummary }) {
  const { plan, limits, features, usage, billing } = account;
  const rows = [
    ['Collections', `${usage.collections} of ${limits.collections}`],
    ['Uploaded photos', `${usage.images} of ${limits.images}`],
    ['Uploads in the last hour', `${usage.uploadsThisHour} of ${limits.uploadsPerHour}`],
    ['Photos per item', `up to ${limits.photosPerItem}`],
    ['Items per collection', `up to ${limits.itemsPerCollection}`],
    ['Largest photo', `${Math.round(limits.uploadBytes / (1024 * 1024))} MB, kept at ${limits.imageMaxEdgePx} px`],
    ['Collection themes', features.collectionThemes ? 'Yes' : 'Pro only'],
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
      {/* Google Play allows only its own billing for digital purchases in the Android app. */}
      {!isAndroidApp && billing !== null && <ManageBilling billing={billing} />}
      {!isAndroidApp && billing === null && plan === 'free' && <GoPro />}
      {!isAndroidApp && plan === 'free' && (
        <p className="muted">
          <Link to="/pricing">Compare Free and Pro</Link>
        </p>
      )}
    </div>
  );
}
