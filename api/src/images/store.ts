import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectVersionsCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
  type ObjectIdentifier,
} from '@aws-sdk/client-s3';
import { createPresignedPost, type PresignedPost } from '@aws-sdk/s3-presigned-post';

let client: S3Client | undefined;
const s3 = () => (client ??= new S3Client({}));

function bucket(): string {
  const name = process.env.IMAGES_BUCKET;
  if (name === undefined || name === '') throw new Error('IMAGES_BUCKET is not set');
  return name;
}

export const incomingPrefix = (sub: string): string => `incoming/${sub}/`;
export const uploadsPrefix = (sub: string): string => `uploads/${sub}/`;
export const incomingKey = (sub: string, uploadId: string): string => `${incomingPrefix(sub)}${uploadId}`;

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

/** Every version and delete marker, so nothing is left for the undo window; returns how many were removed. */
export async function removeEverythingUnder(prefix: string): Promise<number> {
  const versions: ObjectIdentifier[] = [];
  let keyMarker: string | undefined;
  let versionIdMarker: string | undefined;
  do {
    const page = await s3().send(
      new ListObjectVersionsCommand({
        Bucket: bucket(),
        Prefix: prefix,
        ...(keyMarker === undefined ? {} : { KeyMarker: keyMarker }),
        ...(versionIdMarker === undefined ? {} : { VersionIdMarker: versionIdMarker }),
      }),
    );
    for (const v of [...(page.Versions ?? []), ...(page.DeleteMarkers ?? [])]) {
      if (v.Key !== undefined) versions.push({ Key: v.Key, ...(v.VersionId === undefined ? {} : { VersionId: v.VersionId }) });
    }
    keyMarker = page.IsTruncated === true ? page.NextKeyMarker : undefined;
    versionIdMarker = page.IsTruncated === true ? page.NextVersionIdMarker : undefined;
  } while (keyMarker !== undefined);

  for (let i = 0; i < versions.length; i += 1000) {
    const result = await s3().send(
      new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: versions.slice(i, i + 1000), Quiet: true } }),
    );
    const failed = result.Errors ?? [];
    if (failed.length > 0) throw new Error(`Could not delete ${failed.length} objects under ${prefix}: ${failed[0]?.Code ?? 'unknown'}`);
  }
  return versions.length;
}
