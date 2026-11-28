import { AccountSettingsSchema } from '@cc/shared';
import type { Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { getSettings, putSettings } from '../db/settings.js';

export function registerSettingsRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.get('/settings', requireAuth, async (c) => c.json({ settings: await getSettings(c.get('user').sub) }));

  app.put('/settings', requireAuth, async (c) => {
    const settings = AccountSettingsSchema.parse(await c.req.json());
    return c.json({ settings: await putSettings(c.get('user').sub, settings) });
  });
}
