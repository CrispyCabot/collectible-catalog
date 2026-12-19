import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { AuthedEnv } from './AuthedEnv.js';
import type { BillingDeps } from './billing/BillingDeps.js';
import { dynamoBillingDb } from './billing/dynamoBillingDb.js';
import { paddleSettings, ssmPaddleSecrets } from './billing/paddleConfig.js';
import { cognitoVerifier, createAuthMiddleware, createOptionalAuthMiddleware } from './auth.js';
import { errorHandler, notFound } from './errors.js';
import { requestBodyLimit } from './requestBodyLimit.js';
import { registerOAuthRoutes } from './mcp/oauth.js';
import { registerMcpRoutes } from './mcp/routes.js';
import { registerAccountRoutes } from './routes/account.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerBillingRoutes } from './routes/billing.js';
import { registerCollectionRoutes } from './routes/collections.js';
import { registerFeedbackRoutes } from './routes/feedback.js';
import { registerImageRoutes } from './routes/images.js';
import { registerItemRoutes } from './routes/items.js';
import { registerLookupRoutes } from './routes/lookups.js';
import { registerPublicRoutes } from './routes/public.js';
import { registerSettingsRoutes } from './routes/settings.js';
import { registerWishlistRoutes } from './routes/wishlist.js';

export const ANDROID_APP_ORIGIN = 'https://localhost';

export function createApp(): Hono<AuthedEnv> {
  const app = new Hono<AuthedEnv>();

  app.use(
    '*',
    cors({
      origin: (origin) => (origin === ANDROID_APP_ORIGIN ? origin : (process.env.WEB_ORIGIN ?? origin)),
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type'],
    }),
  );
  app.use('*', requestBodyLimit);

  app.get('/health', (c) => c.json({ status: 'ok' }));

  const verify = cognitoVerifier();
  const requireAuth = createAuthMiddleware(verify);
  const optionalAuth = createOptionalAuthMiddleware(verify);

  const billing: BillingDeps = {
    db: dynamoBillingDb,
    secrets: ssmPaddleSecrets(),
    settings: paddleSettings(),
    fetch,
    now: () => new Date(),
  };

  registerSettingsRoutes(app, requireAuth);
  registerAccountRoutes(app, requireAuth, billing);
  registerBillingRoutes(app, requireAuth, billing);
  registerAdminRoutes(app, requireAuth);
  registerPublicRoutes(app);
  registerFeedbackRoutes(app, optionalAuth);
  registerLookupRoutes(app, requireAuth);
  registerItemRoutes(app, requireAuth);
  registerWishlistRoutes(app, requireAuth);
  registerImageRoutes(app, requireAuth);
  registerCollectionRoutes(app, requireAuth, optionalAuth);
  registerOAuthRoutes(app);
  registerMcpRoutes(app, verify, (request) => app.fetch(request));

  app.notFound(notFound);
  app.onError(errorHandler);
  return app;
}
