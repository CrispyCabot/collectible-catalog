import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { LOOKUP_IDS } from '@cc/shared';
import type { Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { createAdminMiddleware, isAdmin } from '../auth.js';
import { freeLimitReport } from '../db/freeLimitReport.js';
import { getLookup } from '../db/lookups.js';
import { ApiError } from '../errors.js';
import { lookupIdOf } from './lookups.js';

export function registerAdminRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  const requireAdmin = createAdminMiddleware();

  app.get('/me', requireAuth, (c) => c.json({ sub: c.get('user').sub, isAdmin: isAdmin(c.get('user')) }));

  app.get('/admin/lookups', requireAuth, requireAdmin, async (c) =>
    c.json({ lookups: await Promise.all(LOOKUP_IDS.map(getLookup)) }),
  );

  app.get('/admin/free-limits', requireAuth, requireAdmin, async (c) =>
    c.json({ report: await freeLimitReport(c.get('user').sub) }),
  );

  app.post('/admin/lookups/:lookupId/refresh', requireAuth, requireAdmin, async (c) => {
    const lookupId = lookupIdOf(c.req.param('lookupId'));
    const lookup = await getLookup(lookupId);
    if (lookup.refreshing) return c.json({ lookup });
    const functionName = process.env.LOOKUP_REFRESH_FN;
    if (functionName === undefined || functionName === '') throw new ApiError(500, 'internal_error', 'Internal server error');
    await new LambdaClient({}).send(
      new InvokeCommand({ FunctionName: functionName, InvocationType: 'Event', Payload: JSON.stringify({ lookupId }) }),
    );
    return c.json({ lookup: { ...lookup, refreshing: true, startedAt: new Date().toISOString() } }, 202);
  });
}
