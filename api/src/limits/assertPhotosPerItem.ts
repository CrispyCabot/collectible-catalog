import { itemImageKeys, type ParsedItemInput } from '@cc/shared';
import type { Account } from './Account.js';
import { limitReached } from './limitReached.js';

/** Items saved before a lower limit keep their photos; only adding past the limit is refused. */
export function assertPhotosPerItem(
  account: Account,
  input: Pick<ParsedItemInput, 'imageKey' | 'moreImageKeys'>,
  previousCount: number,
): void {
  const count = itemImageKeys(input).length;
  const allowed = account.limits.photosPerItem;
  if (count > allowed && count > previousCount) {
    throw limitReached(account, allowed, allowed === 1 ? 'photo per item' : 'photos per item', 'Remove a photo to add another.');
  }
}
