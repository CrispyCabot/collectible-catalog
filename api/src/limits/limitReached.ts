import { ApiError } from '../errors.js';
import type { Account } from './Account.js';
import { PLAN_NAMES } from './plans.js';

export function limitReached(account: Account, allowed: number, noun: string, remedy: string): ApiError {
  return new ApiError(429, 'limit_reached', `The ${PLAN_NAMES[account.plan]} plan allows ${allowed} ${noun}. ${remedy}`);
}
