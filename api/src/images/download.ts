import { ApiError } from '../errors.js';

export const DOWNLOAD_TIMEOUT_MS = 15_000;

const unreachable = (url: string, reason: string) =>
  new ApiError(400, 'image_unreachable', `Could not download the photo at ${url}: ${reason}.`);

const tooLarge = (maxBytes: number) =>
  new ApiError(413, 'image_too_large', `Photos can be at most ${maxBytes / (1024 * 1024)} MB.`);

async function readCapped(res: Response, maxBytes: number): Promise<Uint8Array> {
  if (Number(res.headers.get('content-length') ?? 0) > maxBytes) throw tooLarge(maxBytes);
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of res.body ?? []) {
    total += chunk.byteLength;
    if (total > maxBytes) throw tooLarge(maxBytes);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function downloadImage(url: string, maxBytes: number): Promise<Uint8Array> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
    if (!res.ok) throw unreachable(url, `the server answered ${res.status}`);
    return await readCapped(res, maxBytes);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') throw unreachable(url, 'it took too long');
    if (err instanceof TypeError) throw unreachable(url, 'the address could not be reached');
    throw err;
  }
}
