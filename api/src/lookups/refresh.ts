import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { LOOKUP_IDS, type LookupEntry, type LookupId } from '@cc/shared';
import type { Context } from 'aws-lambda';
import { deleteEntries, listEntries, markRefreshFinished, markRefreshStarted, putEntries } from '../db/lookups.js';
import type { RefreshEvent } from './RefreshEvent.js';
import { storeImage } from './images.js';
import { LOOKUP_SOURCES } from './registry.js';

const SAFETY_MARGIN_MS = 90_000;

async function processPage(lookupId: LookupId, runId: string, page: string): Promise<void> {
  const parsed = await LOOKUP_SOURCES[lookupId].parsePage(page);
  const entries: LookupEntry[] = [];
  for (const entry of parsed) {
    entries.push({
      sourceId: entry.sourceId,
      name: entry.name,
      url: entry.url,
      fields: entry.fields,
      imageKey: entry.imageUrl === null ? null : await storeImage(lookupId, entry.sourceId, entry.imageUrl).catch(() => null),
    });
  }
  await putEntries(lookupId, runId, entries);
}

async function finish(lookupId: LookupId, runId: string): Promise<void> {
  const entries = await listEntries(lookupId);
  const stale = entries.filter((e) => e.runId !== runId).map((e) => e.sourceId);
  await deleteEntries(lookupId, stale);
  await markRefreshFinished(lookupId, entries.length - stale.length);
}

async function continueLater(event: Required<RefreshEvent>, functionName: string): Promise<void> {
  await new LambdaClient({}).send(
    new InvokeCommand({ FunctionName: functionName, InvocationType: 'Event', Payload: JSON.stringify(event) }),
  );
}

export async function refresh(event: RefreshEvent, context: Pick<Context, 'getRemainingTimeInMillis' | 'functionName'>): Promise<void> {
  const { lookupId } = event;
  let runId = event.runId;
  let pending = event.pending;

  if (runId === undefined || pending === undefined) {
    runId = crypto.randomUUID();
    if (!(await markRefreshStarted(lookupId, runId))) return;
    pending = await LOOKUP_SOURCES[lookupId].listPages();
  }

  while (pending.length > 0) {
    if (context.getRemainingTimeInMillis() < SAFETY_MARGIN_MS) {
      await continueLater({ lookupId, runId, pending }, context.functionName);
      return;
    }
    const [page, ...rest] = pending;
    await processPage(lookupId, runId, page!).catch((err: unknown) => console.error('lookup page failed', page, err));
    pending = rest;
  }
  await finish(lookupId, runId);
}

export async function handler(event: Partial<RefreshEvent>, context: Context): Promise<void> {
  const ids = event.lookupId === undefined ? LOOKUP_IDS : [event.lookupId];
  for (const lookupId of ids) await refresh({ ...event, lookupId }, context);
}
