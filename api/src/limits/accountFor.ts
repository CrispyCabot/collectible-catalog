import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { PLAN, type Plan, type PlanLimits, userPk } from '@cc/shared';
import type { AuthedUser } from '../AuthedUser.js';
import { grantsPro, isBillingRecord, toBillingSummary } from '../billing/entitlement.js';
import { docClient, tableName } from '../db/client.js';
import type { Account } from './Account.js';
import { PLAN_FEATURES, PLAN_LIMITS, PRO_GROUPS, isPlan } from './plans.js';

export function resolveAccount(
  user: AuthedUser,
  record: { plan?: unknown; limits?: unknown; billing?: unknown } | undefined,
): Account {
  const proGroups = [...PRO_GROUPS, process.env.ADMIN_GROUP || 'admin'];
  const stored = record?.plan;
  const billing = isBillingRecord(record?.billing) ? record.billing : null;
  const plan: Plan =
    user.groups.some((g) => proGroups.includes(g)) || grantsPro(billing) ? 'pro' : isPlan(stored) ? stored : 'free';
  const limits: PlanLimits = { ...PLAN_LIMITS[plan] };
  const overrides = (record?.limits ?? {}) as Partial<Record<keyof PlanLimits, unknown>>;
  for (const key of Object.keys(limits) as (keyof PlanLimits)[]) {
    const value = overrides[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) limits[key] = value;
  }
  return { plan, limits, features: PLAN_FEATURES[plan], billing: billing === null ? null : toBillingSummary(billing) };
}

/** The `USER#<sub>` / `PLAN` item's `plan` picks the tier, its `limits` map overrides single values and a live Paddle `billing` grants Pro. */
export async function accountFor(user: AuthedUser): Promise<Account> {
  const result = await docClient().send(new GetCommand({ TableName: tableName(), Key: { PK: userPk(user.sub), SK: PLAN } }));
  return resolveAccount(user, result.Item);
}
