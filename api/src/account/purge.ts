import type { PurgeRequest } from './PurgeRequest.js';
import type { PurgeSummary } from './PurgeSummary.js';
import { assertUserSub, purgeAccount } from './purgeAccount.js';

export async function handler(event: PurgeRequest): Promise<PurgeSummary> {
  assertUserSub(event.sub);
  const summary = await purgeAccount(event.sub);
  console.log(JSON.stringify({ msg: 'account purged', sub: event.sub, ...summary }));
  return summary;
}
