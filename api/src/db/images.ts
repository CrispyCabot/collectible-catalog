import { DeleteCommand, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { IMAGE_SK_PREFIX, UPLOAD_SK_PREFIX, imageSk, uploadSk, userPk } from '@cc/shared';
import type { ImageRecord } from '../images/ImageRecord.js';
import { docClient, tableName } from './client.js';
import { queryAll } from './query.js';

const HOUR_MS = 60 * 60 * 1000;

function toRecord(item: Record<string, unknown>): ImageRecord {
  const ids = item.collectionIds;
  return {
    imageId: String(item.imageId),
    imageKey: String(item.imageKey),
    collectionIds: ids instanceof Set ? [...ids].map(String) : [],
    bytes: Number(item.bytes),
    createdAt: String(item.createdAt),
  };
}

export async function listImages(sub: string): Promise<ImageRecord[]> {
  const items = await queryAll({
    KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
    ExpressionAttributeValues: { ':pk': userPk(sub), ':sk': IMAGE_SK_PREFIX },
  });
  return items.map(toRecord);
}

export async function getImage(sub: string, imageId: string): Promise<ImageRecord | null> {
  const result = await docClient().send(new GetCommand({ TableName: tableName(), Key: { PK: userPk(sub), SK: imageSk(imageId) } }));
  return result.Item === undefined ? null : toRecord(result.Item);
}

export async function putImage(sub: string, image: Omit<ImageRecord, 'collectionIds'>): Promise<void> {
  await docClient().send(new PutCommand({ TableName: tableName(), Item: { PK: userPk(sub), SK: imageSk(image.imageId), ...image } }));
}

export async function deleteImageRecord(sub: string, imageId: string): Promise<void> {
  await docClient().send(new DeleteCommand({ TableName: tableName(), Key: { PK: userPk(sub), SK: imageSk(imageId) } }));
}

export async function addImageCollection(sub: string, imageId: string, collectionId: string): Promise<void> {
  await docClient().send(
    new UpdateCommand({
      TableName: tableName(),
      Key: { PK: userPk(sub), SK: imageSk(imageId) },
      UpdateExpression: 'ADD collectionIds :ids',
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeValues: { ':ids': new Set([collectionId]) },
    }),
  );
}

export async function removeImageCollection(sub: string, imageId: string, collectionId: string): Promise<void> {
  await docClient().send(
    new UpdateCommand({
      TableName: tableName(),
      Key: { PK: userPk(sub), SK: imageSk(imageId) },
      UpdateExpression: 'DELETE collectionIds :ids',
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeValues: { ':ids': new Set([collectionId]) },
    }),
  );
}

export async function countUploadsSince(sub: string, since: Date): Promise<number> {
  const items = await queryAll({
    KeyConditionExpression: 'PK = :pk AND SK BETWEEN :from AND :to',
    ExpressionAttributeValues: { ':pk': userPk(sub), ':from': `${UPLOAD_SK_PREFIX}${since.toISOString()}`, ':to': `${UPLOAD_SK_PREFIX}￿` },
    ProjectionExpression: 'SK',
  });
  return items.length;
}

export async function recordUpload(sub: string, uploadId: string, at: Date): Promise<void> {
  await docClient().send(
    new PutCommand({
      TableName: tableName(),
      Item: { PK: userPk(sub), SK: uploadSk(at.toISOString(), uploadId), expiresAt: Math.floor((at.getTime() + 2 * HOUR_MS) / 1000) },
    }),
  );
}
