import type { Plan, PlanLimits } from '@cc/shared';

export interface Account {
  plan: Plan;
  limits: PlanLimits;
}
