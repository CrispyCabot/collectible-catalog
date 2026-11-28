import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  ENTRY_SK_PREFIX,
  LOOKUP_DEFINITIONS,
  LookupEntrySchema,
  META,
  entrySk,
  lookupPk,
  type Lookup,
  type LookupEntry,
  type LookupId,
} from '@cc/shared';
import { docClient, lookupsTableName } from './client.js';
import { batchWrite, queryAll } from './query.js';

export async function getLookup(id: LookupId): Promise<Lookup> {
  const result = await docClient().send(new GetCommand({ TableName: lookupsTableName(), Key: { PK: lookupPk(id), SK: META } }));
  const meta = result.Item ?? {};
  return {
    ...LOOKUP_DEFINITIONS[id],
    entryCount: Number(meta.entryCount ?? 0),
    refreshedAt: typeof meta.refreshedAt === 'string' ? meta.refreshedAt : null,
    refreshing: meta.refreshing === true,
    startedAt: typeof meta.startedAt === 'string' ? meta.startedAt : null,
    lastDurationMs: typeof meta.lastDurationMs === 'number' ? meta.lastDurationMs : null,
  };
}

export async function markRefreshStarted(id: LookupId, runId: string): Promise<boolean> {
  const staleAfter = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  try {
    await docClient().send(
      new UpdateCommand({
        TableName: lookupsTableName(),
        Key: { PK: lookupPk(id), SK: META },
        UpdateExpression: 'SET refreshing = :true, runId = :run, startedAt = :now',
        ConditionExpression: 'attribute_not_exists(refreshing) OR refreshing = :false OR startedAt < :stale',
        ExpressionAttributeValues: {
          ':true': true,
          ':false': false,
          ':run': runId,
          ':now': new Date().toISOString(),
          ':stale': staleAfter,
        },
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === 'ConditionalCheckFailedException') return false;
    throw err;
  }
}

export async function markRefreshFinished(id: LookupId, entryCount: number): Promise<void> {
  const { startedAt } = await getLookup(id);
  const now = new Date();
  await docClient().send(
    new PutCommand({
      TableName: lookupsTableName(),
      Item: {
        PK: lookupPk(id),
        SK: META,
        refreshing: false,
        entryCount,
        refreshedAt: now.toISOString(),
        ...(startedAt === null ? {} : { startedAt, lastDurationMs: Math.max(0, now.getTime() - Date.parse(startedAt)) }),
      },
    }),
  );
}

export async function putEntries(id: LookupId, runId: string, entries: LookupEntry[]): Promise<void> {
  await batchWrite(
    entries.map((entry) => ({ PutRequest: { Item: { PK: lookupPk(id), SK: entrySk(entry.sourceId), ...entry, runId } } })),
    lookupsTableName(),
  );
}

export async function listEntries(id: LookupId): Promise<(LookupEntry & { runId: string })[]> {
  const records = await queryAll(
    {
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
      ExpressionAttributeValues: { ':pk': lookupPk(id), ':sk': ENTRY_SK_PREFIX },
    },
    lookupsTableName(),
  );
  return records.map((r) => ({ ...LookupEntrySchema.parse(r), runId: String(r.runId ?? '') }));
}

export async function deleteEntries(id: LookupId, sourceIds: string[]): Promise<void> {
  await batchWrite(
    sourceIds.map((s) => ({ DeleteRequest: { Key: { PK: lookupPk(id), SK: entrySk(s) } } })),
    lookupsTableName(),
  );
}
