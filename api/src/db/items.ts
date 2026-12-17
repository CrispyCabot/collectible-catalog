import { DeleteCommand, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import {
  ITEM_SK_PREFIX,
  ItemSchema,
  collectionPk,
  itemSk,
  type CollectibleStatus,
  type Item,
  type ItemSource,
  type ParsedItemInput,
} from '@cc/shared';
import { docClient, tableName } from './client.js';
import { batchWrite, queryAll } from './query.js';

function toItem(record: Record<string, unknown>): Item {
  return ItemSchema.parse({
    ...record,
    imageKey: record.imageKey ?? null,
    value: record.value ?? null,
    quantity: record.quantity ?? 1,
    fields: record.fields ?? {},
    notes: record.notes ?? '',
    source: record.source ?? null,
  });
}

function toRecord(collectionId: string, item: Item): Record<string, unknown> {
  return {
    PK: collectionPk(collectionId),
    SK: itemSk(item.id),
    ...item,
    ...(item.source === null ? {} : { sourceKey: `${item.source.lookupId}:${item.source.sourceId}` }),
  };
}

export async function listItems(collectionId: string): Promise<Item[]> {
  const records = await queryAll({
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
    ExpressionAttributeValues: { ':pk': collectionPk(collectionId), ':sk': ITEM_SK_PREFIX },
  });
  return records.map(toItem);
}

export async function listSourceKeys(collectionId: string): Promise<Set<string>> {
  const records = await queryAll({
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
    ExpressionAttributeValues: { ':pk': collectionPk(collectionId), ':sk': ITEM_SK_PREFIX },
    ProjectionExpression: 'sourceKey',
  });
  return new Set(records.map((r) => r.sourceKey).filter((k): k is string => typeof k === 'string'));
}

export async function getItem(collectionId: string, itemId: string): Promise<Item | null> {
  const result = await docClient().send(
    new GetCommand({ TableName: tableName(), Key: { PK: collectionPk(collectionId), SK: itemSk(itemId) } }),
  );
  return result.Item === undefined ? null : toItem(result.Item);
}

export function newItem(input: ParsedItemInput, source: ItemSource | null): Item {
  const now = new Date().toISOString();
  return { ...input, id: crypto.randomUUID(), source, createdAt: now, updatedAt: now };
}

export async function putItem(collectionId: string, item: Item): Promise<Item> {
  await docClient().send(new PutCommand({ TableName: tableName(), Item: toRecord(collectionId, item) }));
  return item;
}

export async function putItems(collectionId: string, items: Item[]): Promise<void> {
  await batchWrite(items.map((item) => ({ PutRequest: { Item: toRecord(collectionId, item) } })));
}

export async function deleteItem(collectionId: string, itemId: string): Promise<void> {
  await docClient().send(new DeleteCommand({ TableName: tableName(), Key: { PK: collectionPk(collectionId), SK: itemSk(itemId) } }));
}

export async function setStatuses(collectionId: string, itemIds: string[], status: CollectibleStatus): Promise<number> {
  const wanted = new Set(itemIds);
  const now = new Date().toISOString();
  const changed = (await listItems(collectionId))
    .filter((item) => wanted.has(item.id) && item.status !== status)
    .map((item) => ({ ...item, status, updatedAt: now }));
  await putItems(collectionId, changed);
  return changed.length;
}

export async function deleteItems(collectionId: string, itemIds: string[]): Promise<void> {
  await batchWrite(
    itemIds.map((id) => ({ DeleteRequest: { Key: { PK: collectionPk(collectionId), SK: itemSk(id) } } })),
  );
}

export async function listImageKeys(collectionId: string): Promise<Set<string>> {
  const records = await queryAll({
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
    ExpressionAttributeValues: { ':pk': collectionPk(collectionId), ':sk': ITEM_SK_PREFIX },
    ProjectionExpression: 'imageKey, moreImageKeys',
  });
  return new Set(
    records.flatMap((r) => [r.imageKey, ...((r.moreImageKeys as unknown[] | undefined) ?? [])]).filter((k): k is string => typeof k === 'string'),
  );
}
