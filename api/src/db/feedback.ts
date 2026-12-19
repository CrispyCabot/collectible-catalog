import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { FEEDBACK_ALL_PK, feedbackAddressPk } from '@cc/shared';
import { randomUUID } from 'node:crypto';
import { docClient, tableName } from './client.js';
import { queryAll } from './query.js';

const DAY_MS = 24 * 60 * 60 * 1000;

async function countSince(pk: string, since: Date): Promise<number> {
  const items = await queryAll({
    KeyConditionExpression: 'PK = :pk AND SK >= :since',
    ExpressionAttributeValues: { ':pk': pk, ':since': since.toISOString() },
    ProjectionExpression: 'SK',
  });
  return items.length;
}

export const countAddressFeedbackSince = (addressHash: string, since: Date): Promise<number> =>
  countSince(feedbackAddressPk(addressHash), since);

export const countAllFeedbackSince = (since: Date): Promise<number> => countSince(FEEDBACK_ALL_PK, since);

export async function recordFeedback(addressHash: string, at: Date): Promise<void> {
  const sk = `${at.toISOString()}#${randomUUID()}`;
  const expiresAt = Math.floor((at.getTime() + DAY_MS) / 1000);
  await Promise.all(
    [feedbackAddressPk(addressHash), FEEDBACK_ALL_PK].map((pk) =>
      docClient().send(new PutCommand({ TableName: tableName(), Item: { PK: pk, SK: sk, expiresAt } })),
    ),
  );
}
