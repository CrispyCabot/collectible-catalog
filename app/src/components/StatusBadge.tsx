import { STATUS_LABELS, type CollectibleStatus } from '@cc/shared';

export function StatusBadge({ status }: { status: CollectibleStatus }) {
  return <span className={`badge badge--${status}`}>{STATUS_LABELS[status]}</span>;
}
