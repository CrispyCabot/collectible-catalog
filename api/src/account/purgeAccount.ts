import { deleteUserRecords } from '../db/account.js';
import { deleteCollectionPartition, getCollection, listCollectionIds, removeCollectionIndexEntry } from '../db/collections.js';
import { incomingPrefix, removeEverythingUnder, uploadsPrefix } from '../images/store.js';
import type { PurgeSummary } from './PurgeSummary.js';

const SUB_PATTERN = /^[0-9a-f-]{36}$/i;

export function assertUserSub(sub: unknown): asserts sub is string {
  if (typeof sub !== 'string' || !SUB_PATTERN.test(sub)) throw new Error('sub must be a Cognito user sub');
}

export async function purgeAccount(sub: string): Promise<PurgeSummary> {
  let collections = 0;
  let collectionRecords = 0;
  for (const id of await listCollectionIds(sub)) {
    const collection = await getCollection(id);
    if (collection === null || collection.ownerId === sub) {
      collectionRecords += await deleteCollectionPartition(id);
      collections++;
    }
    await removeCollectionIndexEntry(sub, id);
  }

  const imageObjects = (await removeEverythingUnder(uploadsPrefix(sub))) + (await removeEverythingUnder(incomingPrefix(sub)));
  // Last, because the user partition's collection index drives a retry.
  const userRecords = await deleteUserRecords(sub);

  return { collections, collectionRecords, userRecords, imageObjects };
}
