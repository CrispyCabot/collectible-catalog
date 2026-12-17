import sharp from 'sharp';

export class UnreadableImageError extends Error {
  constructor() {
    super('That file is not an image we can read.');
    this.name = 'UnreadableImageError';
  }
}

/** Every accepted upload becomes a WebP no larger than the plan's maxEdgePx on its long edge. */
export async function reencodeImage(original: Uint8Array, maxEdgePx: number): Promise<Uint8Array> {
  try {
    return await sharp(original, { limitInputPixels: 100_000_000 })
      .rotate()
      .resize({ width: maxEdgePx, height: maxEdgePx, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new UnreadableImageError();
  }
}
