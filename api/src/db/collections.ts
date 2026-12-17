import { DeleteCommand, GetCommand, PutCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  COLLECTION_SK_PREFIX,
  CollectionSchema,
  ITEM_SK_PREFIX,
  META,
  PUBLIC_PARTITION,
  collectionIndexSk,
  collectionPk,
  publicSk,
  userPk,
  type Collection,
  type CollectionSettings,
  type CollectionSummary,
  type CreateCollection,
} from '@cc/shared';
import { docClient, tableName } from './client.js';
import { batchWrite, queryAll } from './query.js';

export class VersionConflictError extends Error {
  constructor() {
    super('This collection was changed somewhere else. Reload and try again.');
    this.name = 'VersionConflictError';
  }
}

function publicKeys(collection: Collection): Record<string, string> {
  return collection.visibility === 'public'
    ? { GSI1PK: PUBLIC_PARTITION, GSI1SK: publicSk(collection.updatedAt, collection.id) }
    : {};
}

function indexEntry(collection: Collection): Record<string, unknown> {
  return {
    PK: userPk(collection.ownerId),
    SK: collectionIndexSk(collection.id),
    id: collection.id,
    updatedAt: collection.updatedAt,
  };
}

export function toCollection(item: Record<string, unknown>): Collection {
  return CollectionSchema.parse({
    ...item,
    description: item.description ?? '',
    showValue: item.showValue ?? true,
    fields: item.fields ?? [],
    theme: item.theme ?? null,
    coverItemId: item.coverItemId ?? null,
  });
}

export async function createCollection(ownerId: string, input: CreateCollection): Promise<Collection> {
  const now = new Date().toISOString();
  const collection: Collection = {
    id: crypto.randomUUID(),
    ownerId,
    name: input.name,
    description: input.description,
    visibility: input.visibility,
    showValue: true,
    fields: [],
    theme: null,
    coverItemId: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  await docClient().send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: tableName(),
            Item: { PK: collectionPk(collection.id), SK: META, ...collection, ...publicKeys(collection) },
            ConditionExpression: 'attribute_not_exists(PK)',
          },
        },
        { Put: { TableName: tableName(), Item: indexEntry(collection) } },
      ],
    }),
  );
  return collection;
}

export async function getCollection(id: string): Promise<Collection | null> {
  const result = await docClient().send(new GetCommand({ TableName: tableName(), Key: { PK: collectionPk(id), SK: META } }));
  return result.Item === undefined ? null : toCollection(result.Item);
}

export async function getOwnedCollection(id: string, ownerId: string): Promise<Collection | null> {
  const collection = await getCollection(id);
  return collection !== null && collection.ownerId === ownerId ? collection : null;
}

export async function updateCollection(
  id: string,
  ownerId: string,
  changes: { [K in keyof CollectionSettings]?: CollectionSettings[K] | undefined },
  expectedVersion: number,
): Promise<Collection | null> {
  const current = await getOwnedCollection(id, ownerId);
  if (current === null) return null;
  if (current.version !== expectedVersion) throw new VersionConflictError();

  const defined = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
  const next: Collection = { ...current, ...defined, version: current.version + 1, updatedAt: new Date().toISOString() };
  try {
    await docClient().send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: tableName(),
              Item: { PK: collectionPk(id), SK: META, ...next, ...publicKeys(next) },
              ConditionExpression: 'version = :expected AND ownerId = :owner',
              ExpressionAttributeValues: { ':expected': expectedVersion, ':owner': ownerId },
            },
          },
          { Put: { TableName: tableName(), Item: indexEntry(next) } },
        ],
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'TransactionCanceledException') throw new VersionConflictError();
    throw err;
  }
  return next;
}

export async function unpublishCollection(id: string): Promise<Collection | null> {
  const current = await getCollection(id);
  if (current === null) return null;
  const next: Collection = { ...current, visibility: 'private', version: current.version + 1, updatedAt: new Date().toISOString() };
  try {
    await docClient().send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: tableName(),
              Item: { PK: collectionPk(id), SK: META, ...next },
              ConditionExpression: 'version = :expected',
              ExpressionAttributeValues: { ':expected': current.version },
            },
          },
          { Put: { TableName: tableName(), Item: indexEntry(next) } },
        ],
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'TransactionCanceledException') throw new VersionConflictError();
    throw err;
  }
  return next;
}

export async function touchCollection(id: string): Promise<void> {
  const now = new Date().toISOString();
  const collection = await getCollection(id);
  if (collection === null) return;
  await docClient().send(
    new UpdateCommand({
      TableName: tableName(),
      Key: { PK: collectionPk(id), SK: META },
      UpdateExpression:
        collection.visibility === 'public' ? 'SET updatedAt = :now, GSI1SK = :gsi1sk' : 'SET updatedAt = :now',
      ExpressionAttributeValues: {
        ':now': now,
        ...(collection.visibility === 'public' ? { ':gsi1sk': publicSk(now, id) } : {}),
      },
    }),
  );
  await docClient().send(new PutCommand({ TableName: tableName(), Item: indexEntry({ ...collection, updatedAt: now }) }));
}

/** Settings, items and value history; returns how many records were deleted. */
export async function deleteCollectionPartition(id: string): Promise<number> {
  const items = await queryAll({
    KeyConditionExpression: 'PK = :pk',
    ExpressionAttributeValues: { ':pk': collectionPk(id) },
    ProjectionExpression: 'PK, SK',
  });
  await batchWrite(items.map((i) => ({ DeleteRequest: { Key: { PK: i.PK, SK: i.SK } } })));
  return items.length;
}

export async function removeCollectionIndexEntry(ownerId: string, id: string): Promise<void> {
  await docClient().send(new DeleteCommand({ TableName: tableName(), Key: { PK: userPk(ownerId), SK: collectionIndexSk(id) } }));
}

export async function deleteCollection(id: string, ownerId: string): Promise<boolean> {
  const collection = await getOwnedCollection(id, ownerId);
  if (collection === null) return false;
  await deleteCollectionPartition(id);
  await removeCollectionIndexEntry(ownerId, id);
  return true;
}

export async function listCollectionIds(ownerId: string): Promise<string[]> {
  const entries = await queryAll({
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
    ExpressionAttributeValues: { ':pk': userPk(ownerId), ':sk': COLLECTION_SK_PREFIX },
  });
  return entries.map((e) => String(e.id));
}

export async function summarize(collection: Collection): Promise<CollectionSummary> {
  const items = await queryAll({
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
    ExpressionAttributeValues: { ':pk': collectionPk(collection.id), ':sk': ITEM_SK_PREFIX },
    ProjectionExpression: 'id, #status, imageKey',
    ExpressionAttributeNames: { '#status': 'status' },
  });
  const cover =
    items.find((i) => i.id === collection.coverItemId && typeof i.imageKey === 'string') ??
    items.find((i) => i.status === 'owned' && typeof i.imageKey === 'string') ??
    items.find((i) => typeof i.imageKey === 'string');
  return {
    id: collection.id,
    name: collection.name,
    description: collection.description,
    visibility: collection.visibility,
    updatedAt: collection.updatedAt,
    itemCount: items.length,
    ownedCount: items.filter((i) => i.status === 'owned').length,
    coverImageKey: cover === undefined ? null : String(cover.imageKey),
    theme: collection.theme,
  };
}

export async function listCollections(ownerId: string): Promise<CollectionSummary[]> {
  const ids = await listCollectionIds(ownerId);
  const collections = await Promise.all(ids.map((id) => getCollection(id)));
  const summaries = await Promise.all(
    collections.filter((c): c is Collection => c !== null).map((c) => summarize(c)),
  );
  return summaries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function browsePublic(limit: number, cursor: string | null): Promise<{ collections: Collection[]; cursor: string | null }> {
  const result = await docClient().send(
    new QueryCommand({
      TableName: tableName(),
      IndexName: 'GSI1',
      KeyConditionExpression: 'GSI1PK = :pk',
      ExpressionAttributeValues: { ':pk': PUBLIC_PARTITION },
      ScanIndexForward: false,
      Limit: limit,
      ...(cursor === null ? {} : { ExclusiveStartKey: JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) }),
    }),
  );
  return {
    collections: (result.Items ?? []).map(toCollection),
    cursor:
      result.LastEvaluatedKey === undefined
        ? null
        : Buffer.from(JSON.stringify(result.LastEvaluatedKey)).toString('base64url'),
  };
}
