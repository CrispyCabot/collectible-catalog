import { userPk } from '@cc/shared';
import { batchWrite, queryAll } from './query.js';

/** Settings, plan, collection index, photo records and upload records. */
export async function deleteUserRecords(sub: string): Promise<number> {
  const keys = await queryAll({
    KeyConditionExpression: 'PK = :pk',
    ExpressionAttributeValues: { ':pk': userPk(sub) },
    ProjectionExpression: 'PK, SK',
  });
  await batchWrite(keys.map((k) => ({ DeleteRequest: { Key: { PK: k.PK, SK: k.SK } } })));
  return keys.length;
}
