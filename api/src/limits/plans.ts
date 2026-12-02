import type { Plan, PlanLimits } from '@cc/shared';

const MB = 1024 * 1024;

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: {
    collections: 100,
    itemsPerCollection: 5000,
    images: 250,
    uploadBytes: 10 * MB,
    uploadsPerHour: 30,
  },
  pro: {
    collections: 100,
    itemsPerCollection: 5000,
    images: 5000,
    uploadBytes: 25 * MB,
    uploadsPerHour: 150,
  },
};

/** Shared Cognito groups (chrisbridewell-infrastructure) whose members get Pro in every app. */
export const PRO_GROUPS = ['pro', 'admin'];

export const PLAN_NAMES: Record<Plan, string> = { free: 'Free', pro: 'Pro' };

export const IMAGE_MAX_EDGE_PX = 1600;

export function isPlan(value: unknown): value is Plan {
  return value === 'free' || value === 'pro';
}
