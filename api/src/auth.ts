import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { createMiddleware } from 'hono/factory';
import type { AuthedEnv } from './AuthedEnv.js';
import type { AuthedUser } from './AuthedUser.js';
import { ApiError } from './errors.js';

export type TokenVerifier = (token: string) => Promise<AuthedUser>;

function bearer(header: string | undefined): string | null {
  return header !== undefined && header.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
}

export function createAuthMiddleware(verify: TokenVerifier) {
  return createMiddleware<AuthedEnv>(async (c, next) => {
    const token = bearer(c.req.header('Authorization'));
    if (token === null) throw new ApiError(401, 'unauthorized', 'Missing bearer token');
    try {
      c.set('user', await verify(token));
    } catch {
      throw new ApiError(401, 'unauthorized', 'Invalid token');
    }
    await next();
  });
}

export function createOptionalAuthMiddleware(verify: TokenVerifier) {
  return createMiddleware<AuthedEnv>(async (c, next) => {
    const token = bearer(c.req.header('Authorization'));
    if (token !== null) {
      try {
        c.set('user', await verify(token));
      } catch {
        // Treated as anonymous: these routes also serve signed-out visitors.
      }
    }
    await next();
  });
}

export function isAdmin(user: AuthedUser | undefined): boolean {
  return user !== undefined && user.groups.includes(process.env.ADMIN_GROUP || 'admin');
}

export function createAdminMiddleware() {
  return createMiddleware<AuthedEnv>(async (c, next) => {
    if (!isAdmin(c.get('user'))) throw new ApiError(403, 'forbidden', 'Admins only');
    await next();
  });
}

// Built lazily so importing this module never needs USER_POOL_ID to be set.
export function cognitoVerifier(): TokenVerifier {
  let verifier: ReturnType<typeof build> | undefined;
  function build() {
    return CognitoJwtVerifier.create({
      userPoolId: process.env.USER_POOL_ID ?? '',
      tokenUse: 'access',
      clientId: [process.env.USER_POOL_CLIENT_ID ?? '', process.env.MCP_CLIENT_ID ?? ''].filter((id) => id !== ''),
    });
  }
  return async (token) => {
    verifier ??= build();
    const payload = await verifier.verify(token);
    const groups = payload['cognito:groups'];
    return {
      sub: payload.sub,
      username: String(payload.username),
      groups: Array.isArray(groups) ? groups.map(String) : [],
      clientId: String(payload.client_id),
    };
  };
}
