import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createHash } from 'node:crypto';
import { politeFetch } from './politeFetch.js';

const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

let s3: S3Client | undefined;

async function exists(bucket: string, key: string): Promise<boolean> {
  try {
    await s3!.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

// Returns an imageKey for the app: a copied S3 key, or the source URL itself when hotlinking.
export async function storeImage(lookupId: string, url: string): Promise<string | null> {
  if (process.env.LOOKUP_IMAGE_MODE === 'hotlink') return url;
  const bucket = process.env.IMAGES_BUCKET;
  if (bucket === undefined || bucket === '') return url;
  s3 ??= new S3Client({});

  const stem = `l/${lookupId}/${createHash('sha1').update(url).digest('hex').slice(0, 24)}`;
  for (const ext of Object.values(TYPES)) {
    if (await exists(bucket, `i/${stem}.${ext}`)) return `${stem}.${ext}`;
  }

  const res = await politeFetch(url);
  const contentType = (res.headers.get('content-type') ?? '').split(';')[0]!.trim();
  const ext = TYPES[contentType];
  if (!res.ok || ext === undefined) return null;
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: `i/${stem}.${ext}`,
      Body: new Uint8Array(await res.arrayBuffer()),
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
  return `${stem}.${ext}`;
}
