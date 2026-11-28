import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { AuthedEnv } from './AuthedEnv.js';
import { cognitoVerifier, createAuthMiddleware, createOptionalAuthMiddleware } from './auth.js';
import { errorHandler, notFound } from './errors.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerCollectionRoutes } from './routes/collections.js';
import { registerItemRoutes } from './routes/items.js';
import { registerLookupRoutes } from './routes/lookups.js';
import { registerPublicRoutes } from './routes/public.js';
import { registerSettingsRoutes } from './routes/settings.js';

export function createApp(): Hono<AuthedEnv> {
  const app = new Hono<AuthedEnv>();

  app.use(
    '*',
    cors({
      origin: (origin) => process.env.WEB_ORIGIN ?? origin,
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type'],
    }),
  );

  app.get('/health', (c) => c.json({ status: 'ok' }));

  const verify = cognitoVerifier();
  const requireAuth = createAuthMiddleware(verify);
  const optionalAuth = createOptionalAuthMiddleware(verify);

  registerSettingsRoutes(app, requireAuth);
  registerAdminRoutes(app, requireAuth);
  registerPublicRoutes(app);
  registerLookupRoutes(app, requireAuth);
  registerItemRoutes(app, requireAuth);
  registerCollectionRoutes(app, requireAuth, optionalAuth);

  app.notFound(notFound);
  app.onError(errorHandler);
  return app;
}
