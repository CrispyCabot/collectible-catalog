import type { BillingInterval } from '@cc/shared';

/** Stored as `billing` on the user's PLAN item; written only by the Paddle webhook. */
export interface BillingRecord {
  provider: 'paddle';
  subscriptionId: string;
  customerId: string;
  status: string;
  interval: BillingInterval | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  occurredAt: string;
}
