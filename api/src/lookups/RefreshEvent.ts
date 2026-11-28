import type { LookupId } from '@cc/shared';

export interface RefreshEvent {
  lookupId: LookupId;
  runId?: string;
  pending?: string[];
}
