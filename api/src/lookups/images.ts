import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { lookupImageKey } from '@cc/shared';
import { politeFetch } from './politeFetch.js';

const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

let s3: S3Client | undefined;

async function storedSource(bucket: string, key: string): Promise<string | null> {
  try {
    const head = await s3!.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return head.Metadata?.['source-url'] ?? null;
  } catch {
    return null;
  }
}

// Returns an imageKey for the app: a copied S3 key, or the source URL itself when hotlinking.
export async function storeImage(lookupId: string, sourceId: string, url: string): Promise<string | null> {
  if (process.env.LOOKUP_IMAGE_MODE === 'hotlink') return url;
  const bucket = process.env.IMAGES_BUCKET;
  if (bucket === undefined || bucket === '') return url;
  s3 ??= new S3Client({});

  for (const ext of Object.values(TYPES)) {
    const key = lookupImageKey(lookupId, sourceId, ext);
    if ((await storedSource(bucket, key)) === url) return key;
  }

  const res = await politeFetch(url);
  const contentType = (res.headers.get('content-type') ?? '').split(';')[0]!.trim();
  const ext = TYPES[contentType];
  if (!res.ok || ext === undefined) return null;
  const key = lookupImageKey(lookupId, sourceId, ext);
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: new Uint8Array(await res.arrayBuffer()),
      ContentType: contentType,
      Metadata: { 'source-url': url },
      CacheControl: 'public, max-age=86400',
    }),
  );
  return key;
}
