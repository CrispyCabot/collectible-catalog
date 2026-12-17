import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import {
  COLLECTION_SK_PREFIX,
  IMAGE_SK_PREFIX,
  META,
  PLAN,
  type FreeLimitReport,
} from '@cc/shared';
import { grantsPro, isBillingRecord } from '../billing/entitlement.js';
import { PLAN_LIMITS } from '../limits/plans.js';
import { docClient, tableName } from './client.js';

interface UserCounts {
  collections: number;
  images: number;
  themes: number;
  pro: boolean;
}

/**
 * Reads the whole table. Pro by billing or a stored plan is left out; Pro by Cognito group is not visible here,
 * so `skipSub` (the admin asking) is left out by hand.
 */
export async function freeLimitReport(skipSub: string): Promise<FreeLimitReport> {
  const users = new Map<string, UserCounts>();
  const user = (sub: string): UserCounts => {
    let counts = users.get(sub);
    if (counts === undefined) {
      counts = { collections: 0, images: 0, themes: 0, pro: false };
      users.set(sub, counts);
    }
    return counts;
  };

  let start: Record<string, unknown> | undefined;
  do {
    const page = await docClient().send(
      new ScanCommand({
        TableName: tableName(),
        ProjectionExpression: 'PK, SK, #plan, billing, theme, ownerId',
        ExpressionAttributeNames: { '#plan': 'plan' },
        ...(start === undefined ? {} : { ExclusiveStartKey: start }),
      }),
    );
    for (const item of page.Items ?? []) {
      const pk = String(item.PK);
      const sk = String(item.SK);
      if (pk.startsWith('USER#')) {
        const counts = user(pk.slice('USER#'.length));
        if (sk.startsWith(COLLECTION_SK_PREFIX)) counts.collections += 1;
        if (sk.startsWith(IMAGE_SK_PREFIX)) counts.images += 1;
        if (sk === PLAN) counts.pro = item.plan === 'pro' || (isBillingRecord(item.billing) && grantsPro(item.billing));
      }
      if (pk.startsWith(COLLECTION_SK_PREFIX) && sk === META && item.theme !== undefined && item.theme !== null) {
        user(String(item.ownerId)).themes += 1;
      }
    }
    start = page.LastEvaluatedKey;
  } while (start !== undefined);

  const free = [...users.entries()].filter(([sub, counts]) => sub !== skipSub && !counts.pro).map(([, counts]) => counts);
  const limits = PLAN_LIMITS.free;
  const overCollections = (c: UserCounts) => c.collections > limits.collections;
  const overImages = (c: UserCounts) => c.images > limits.images;
  const themed = (c: UserCounts) => c.themes > 0;
  return {
    freeAccounts: free.length,
    overCollections: free.filter(overCollections).length,
    overImages: free.filter(overImages).length,
    withCollectionThemes: free.filter(themed).length,
    overAny: free.filter((c) => overCollections(c) || overImages(c) || themed(c)).length,
  };
}
