import { VALUE_SK_PREFIX, ValuePointSchema, collectionPk, valueSk, type ValuePoint } from '@cc/shared';
import { batchWrite, queryAll } from './query.js';

export async function recordValues(collectionId: string, points: ValuePoint[]): Promise<void> {
  await batchWrite(
    points.map((point) => ({
      PutRequest: { Item: { PK: collectionPk(collectionId), SK: valueSk(point.itemId, point.at), ...point } },
    })),
  );
}

export async function listValuePoints(collectionId: string): Promise<ValuePoint[]> {
  const records = await queryAll({
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
    ExpressionAttributeValues: { ':pk': collectionPk(collectionId), ':sk': VALUE_SK_PREFIX },
  });
  return records.map((r) => ValuePointSchema.parse({ itemId: r.itemId, at: r.at, value: r.value ?? null }));
}

export async function deleteValuePoints(collectionId: string, itemIds: string[]): Promise<void> {
  const wanted = new Set(itemIds);
  const keys = (await listValuePoints(collectionId))
    .filter((p) => wanted.has(p.itemId))
    .map((p) => ({ DeleteRequest: { Key: { PK: collectionPk(collectionId), SK: valueSk(p.itemId, p.at) } } }));
  await batchWrite(keys);
}

