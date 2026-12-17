import type { BillingSummary } from './BillingSummary.js';
import type { Plan } from './Plan.js';
import type { PlanFeatures } from './PlanFeatures.js';
import type { PlanLimits } from './PlanLimits.js';
import type { PlanUsage } from './PlanUsage.js';

export interface AccountSummary {
  plan: Plan;
  limits: PlanLimits;
  features: PlanFeatures;
  billing: BillingSummary | null;
  usage: PlanUsage;
}
