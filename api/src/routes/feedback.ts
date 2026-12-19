import { FeedbackRequestSchema } from '@cc/shared';
import type { Hono, MiddlewareHandler } from 'hono';
import { getConnInfo } from 'hono/aws-lambda';
import { createHash } from 'node:crypto';
import type { AuthedEnv } from '../AuthedEnv.js';
import { countAddressFeedbackSince, countAllFeedbackSince, recordFeedback } from '../db/feedback.js';
import { ApiError } from '../errors.js';
import { sendFeedbackEmail } from '../feedback/sendFeedbackEmail.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function registerFeedbackRoutes(app: Hono<AuthedEnv>, optionalAuth: MiddlewareHandler<AuthedEnv>): void {
  app.post('/feedback', optionalAuth, async (c) => {
    const request = FeedbackRequestSchema.parse(await c.req.json());
    const now = new Date();
    const address = String(getConnInfo(c).remote.address);
    const addressHash = createHash('sha256').update(address).digest('hex');

    const hourlyLimit = Number(process.env.FEEDBACK_HOURLY_LIMIT);
    if ((await countAddressFeedbackSince(addressHash, new Date(now.getTime() - HOUR_MS))) >= hourlyLimit) {
      throw new ApiError(429, 'rate_limited', `That is ${hourlyLimit} messages in the last hour. Try again later.`);
    }
    if ((await countAllFeedbackSince(new Date(now.getTime() - DAY_MS))) >= Number(process.env.FEEDBACK_DAILY_LIMIT)) {
      throw new ApiError(429, 'rate_limited', 'Too many messages have been sent today. Try again tomorrow.');
    }

    await recordFeedback(addressHash, now);
    await sendFeedbackEmail(request, c.get('user'));
    return c.body(null, 204);
  });
}
