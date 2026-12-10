import type { Context, MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';

export const MAX_REQUEST_BODY_BYTES = 512 * 1024;
// CSV import batches stay just under Lambda's 6 MB request payload limit.
export const MAX_IMPORT_BODY_BYTES = 5 * 1024 * 1024;

const IMPORT_PATH = /^\/collections\/[^/]+\/items\/import$/;

const onError = (c: Context) =>
  c.json({ error: { code: 'payload_too_large', message: 'Request body is too large' } }, 413);

const defaultLimit = bodyLimit({ maxSize: MAX_REQUEST_BODY_BYTES, onError });
const importLimit = bodyLimit({ maxSize: MAX_IMPORT_BODY_BYTES, onError });

export const requestBodyLimit: MiddlewareHandler = (c, next) =>
  (IMPORT_PATH.test(c.req.path) ? importLimit : defaultLimit)(c, next);
