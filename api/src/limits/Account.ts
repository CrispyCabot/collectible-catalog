import type { BillingSummary, Plan, PlanFeatures, PlanLimits } from '@cc/shared';

export interface Account {
  plan: Plan;
  limits: PlanLimits;
  features: PlanFeatures;
  billing: BillingSummary | null;
}
