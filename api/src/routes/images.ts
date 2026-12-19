import { DirectImageSchema, FinishUploadSchema, UploadRequestSchema, uploadedImageKey } from '@cc/shared';
import type { Context, Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import type { AuthedUser } from '../AuthedUser.js';
import { getOwnedCollection } from '../db/collections.js';
import { countUploadsSince, listImages, putImage, recordUpload } from '../db/images.js';
import { ApiError } from '../errors.js';
import { downloadImage } from '../images/download.js';
import { releaseOrphans } from '../images/ownership.js';
import { UnreadableImageError, reencodeImage } from '../images/reencode.js';
import { incomingKey, presignUpload, readObject, removeObject, writeImage } from '../images/store.js';
import type { Account } from '../limits/Account.js';
import { accountFor } from '../limits/accountFor.js';
import { limitReached } from '../limits/limitReached.js';

const HOUR_MS = 60 * 60 * 1000;

async function requireOwnedCollection(c: Context<AuthedEnv>): Promise<void> {
  if ((await getOwnedCollection(c.req.param('id') ?? '', c.get('user').sub)) === null) {
    throw new ApiError(404, 'not_found', 'Not found');
  }
}

const tooManyImages = (account: Account) =>
  limitReached(account, account.limits.images, 'uploaded photos', 'Delete items with photos to upload more.');

async function startUpload(user: AuthedUser, account: Account): Promise<string> {
  const images = await releaseOrphans(user.sub, await listImages(user.sub));
  if (images.length >= account.limits.images) throw tooManyImages(account);

  const now = new Date();
  const recent = await countUploadsSince(user.sub, new Date(now.getTime() - HOUR_MS));
  if (recent >= account.limits.uploadsPerHour) {
    throw new ApiError(429, 'rate_limited', `That is ${account.limits.uploadsPerHour} uploads in the last hour. Try again later.`);
  }

  const uploadId = crypto.randomUUID();
  await recordUpload(user.sub, uploadId, now);
  return uploadId;
}

async function storeImage(sub: string, uploadId: string, original: Uint8Array, account: Account): Promise<string> {
  let webp: Uint8Array;
  try {
    webp = await reencodeImage(original, account.limits.imageMaxEdgePx);
  } catch (err) {
    if (err instanceof UnreadableImageError) throw new ApiError(400, 'unreadable_image', err.message);
    throw err;
  }
  const imageKey = uploadedImageKey(sub, uploadId);
  await writeImage(imageKey, webp);
  await putImage(sub, { imageId: uploadId, imageKey, bytes: webp.byteLength, createdAt: new Date().toISOString() });
  return imageKey;
}

/**
 * The web app posts the original straight to S3 under `incoming/` (size-capped by the signed policy), then asks
 * the API to shrink it. The connector sends the picture in one call instead, as base64 data or an https link.
 */
export function registerImageRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.post('/collections/:id/upload-url', requireAuth, async (c) => {
    const user = c.get('user');
    const parsed = UploadRequestSchema.safeParse(await c.req.json());
    if (!parsed.success) throw new ApiError(400, 'unsupported_type', 'Upload a PNG, JPEG, WebP, or GIF.');
    await requireOwnedCollection(c);

    const account = await accountFor(user);
    const uploadId = await startUpload(user, account);
    const upload = await presignUpload(incomingKey(user.sub, uploadId), parsed.data.contentType, account.limits.uploadBytes);
    return c.json({ uploadId, upload, maxBytes: account.limits.uploadBytes });
  });

  app.post('/collections/:id/images', requireAuth, async (c) => {
    const user = c.get('user');
    const { uploadId } = FinishUploadSchema.parse(await c.req.json());
    await requireOwnedCollection(c);

    const source = incomingKey(user.sub, uploadId);
    const account = await accountFor(user);
    if ((await listImages(user.sub)).length >= account.limits.images) {
      await removeObject(source);
      throw tooManyImages(account);
    }

    const original = await readObject(source);
    if (original === null) throw new ApiError(400, 'upload_missing', 'The upload did not arrive. Try again.');

    try {
      return c.json({ imageKey: await storeImage(user.sub, uploadId, original, account) }, 201);
    } finally {
      await removeObject(source);
    }
  });

  app.post('/collections/:id/images/direct', requireAuth, async (c) => {
    const user = c.get('user');
    const body = DirectImageSchema.parse(await c.req.json());
    await requireOwnedCollection(c);

    const account = await accountFor(user);
    const original = 'url' in body ? await downloadImage(body.url, account.limits.uploadBytes) : Buffer.from(body.data, 'base64');
    const uploadId = await startUpload(user, account);
    return c.json({ imageKey: await storeImage(user.sub, uploadId, original, account) }, 201);
  });
}
