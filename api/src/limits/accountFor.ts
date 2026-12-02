import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { PLAN, type Plan, type PlanLimits, userPk } from '@cc/shared';
import type { AuthedUser } from '../AuthedUser.js';
import { docClient, tableName } from '../db/client.js';
import type { Account } from './Account.js';
import { PLAN_LIMITS, PRO_GROUPS, isPlan } from './plans.js';

export function resolveAccount(user: AuthedUser, record: { plan?: unknown; limits?: unknown } | undefined): Account {
  const proGroups = [...PRO_GROUPS, process.env.ADMIN_GROUP || 'admin'];
  const stored = record?.plan;
  const plan: Plan = user.groups.some((g) => proGroups.includes(g)) ? 'pro' : isPlan(stored) ? stored : 'free';
  const limits: PlanLimits = { ...PLAN_LIMITS[plan] };
  const overrides = (record?.limits ?? {}) as Partial<Record<keyof PlanLimits, unknown>>;
  for (const key of Object.keys(limits) as (keyof PlanLimits)[]) {
    const value = overrides[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) limits[key] = value;
  }
  return { plan, limits };
}

/** The `USER#<sub>` / `PLAN` item's `plan` picks the tier and its `limits` map overrides single values. */
export async function accountFor(user: AuthedUser): Promise<Account> {
  const result = await docClient().send(new GetCommand({ TableName: tableName(), Key: { PK: userPk(user.sub), SK: PLAN } }));
  return resolveAccount(user, result.Item);
}
