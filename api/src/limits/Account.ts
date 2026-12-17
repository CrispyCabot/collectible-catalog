import type { BillingSummary, Plan, PlanLimits } from '@cc/shared';

export interface Account {
  plan: Plan;
  limits: PlanLimits;
  billing: BillingSummary | null;
}
