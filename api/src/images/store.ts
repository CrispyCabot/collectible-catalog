import { DeleteObjectCommand, GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost, type PresignedPost } from '@aws-sdk/s3-presigned-post';

let client: S3Client | undefined;
const s3 = () => (client ??= new S3Client({}));

function bucket(): string {
  const name = process.env.IMAGES_BUCKET;
  if (name === undefined || name === '') throw new Error('IMAGES_BUCKET is not set');
  return name;
}

export const incomingKey = (sub: string, uploadId: string): string => `incoming/${sub}/${uploadId}`;

export function presignUpload(key: string, contentType: string, maxBytes: number): Promise<PresignedPost> {
  return createPresignedPost(s3(), {
    Bucket: bucket(),
    Key: key,
    Conditions: [
      ['content-length-range', 1, maxBytes],
      ['eq', '$Content-Type', contentType],
    ],
    Fields: { 'Content-Type': contentType },
    Expires: 300,
  });
}

/** Null when the object does not exist. */
export async function readObject(key: string): Promise<Uint8Array | null> {
  try {
    const result = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
    return result.Body === undefined ? null : await result.Body.transformToByteArray();
  } catch (err) {
    if (err instanceof NoSuchKey) return null;
    throw err;
  }
}

export async function writeImage(key: string, body: Uint8Array): Promise<void> {
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
}

export async function removeObject(key: string): Promise<void> {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}
