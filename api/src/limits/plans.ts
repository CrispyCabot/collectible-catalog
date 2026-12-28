import type { Plan } from '@cc/shared';

/** Shared Cognito groups (chrisbridewell-infrastructure) whose members get Pro in every app. */
export const PRO_GROUPS = ['pro', 'admin'];

export function isPlan(value: unknown): value is Plan {
  return value === 'free' || value === 'pro';
}
