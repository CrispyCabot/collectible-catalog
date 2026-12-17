import { FinishUploadSchema, UploadRequestSchema, uploadedImageKey } from '@cc/shared';
import type { Context, Hono, MiddlewareHandler } from 'hono';
import type { AuthedEnv } from '../AuthedEnv.js';
import { getOwnedCollection } from '../db/collections.js';
import { countUploadsSince, listImages, putImage, recordUpload } from '../db/images.js';
import { ApiError } from '../errors.js';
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

/**
 * Two steps: the client posts the original straight to S3 under `incoming/` (size-capped by the
 * signed policy), then asks the API to shrink it into the WebP that is actually stored and served.
 */
export function registerImageRoutes(app: Hono<AuthedEnv>, requireAuth: MiddlewareHandler): void {
  app.post('/collections/:id/upload-url', requireAuth, async (c) => {
    const user = c.get('user');
    const parsed = UploadRequestSchema.safeParse(await c.req.json());
    if (!parsed.success) throw new ApiError(400, 'unsupported_type', 'Upload a PNG, JPEG, WebP, or GIF.');
    await requireOwnedCollection(c);

    const account = await accountFor(user);
    const images = await releaseOrphans(user.sub, await listImages(user.sub));
    if (images.length >= account.limits.images) throw tooManyImages(account);

    const now = new Date();
    const recent = await countUploadsSince(user.sub, new Date(now.getTime() - HOUR_MS));
    if (recent >= account.limits.uploadsPerHour) {
      throw new ApiError(429, 'rate_limited', `That is ${account.limits.uploadsPerHour} uploads in the last hour. Try again later.`);
    }

    const uploadId = crypto.randomUUID();
    await recordUpload(user.sub, uploadId, now);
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

    let webp: Uint8Array;
    try {
      webp = await reencodeImage(original, account.limits.imageMaxEdgePx);
    } catch (err) {
      await removeObject(source);
      if (err instanceof UnreadableImageError) throw new ApiError(400, 'unreadable_image', err.message);
      throw err;
    }

    const imageKey = uploadedImageKey(user.sub, uploadId);
    await writeImage(imageKey, webp);
    await removeObject(source);
    await putImage(user.sub, { imageId: uploadId, imageKey, bytes: webp.byteLength, createdAt: new Date().toISOString() });
    return c.json({ imageKey }, 201);
  });
}
