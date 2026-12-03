import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { WISHLIST, collectionPk } from '@cc/shared';
import { docClient, tableName } from './client.js';

export async function getWishlistOrder(collectionId: string): Promise<string[]> {
  const result = await docClient().send(new GetCommand({ TableName: tableName(), Key: { PK: collectionPk(collectionId), SK: WISHLIST } }));
  const itemIds: unknown = result.Item?.itemIds;
  return Array.isArray(itemIds) ? itemIds.filter((id): id is string => typeof id === 'string') : [];
}

export async function putWishlistOrder(collectionId: string, itemIds: string[]): Promise<void> {
  await docClient().send(
    new PutCommand({
      TableName: tableName(),
      Item: { PK: collectionPk(collectionId), SK: WISHLIST, itemIds, updatedAt: new Date().toISOString() },
    }),
  );
}

export async function dropFromWishlistOrder(collectionId: string, itemIds: string[]): Promise<void> {
  const leaving = new Set(itemIds);
  const order = await getWishlistOrder(collectionId);
  if (!order.some((id) => leaving.has(id))) return;
  await putWishlistOrder(collectionId, order.filter((id) => !leaving.has(id)));
}
