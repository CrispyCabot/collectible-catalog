export interface PlanLimits {
  collections: number;
  itemsPerCollection: number;
  /** Uploaded photos across all of an account's collections. Lookup photos do not count. */
  images: number;
  uploadBytes: number;
  uploadsPerHour: number;
  photosPerItem: number;
  /** Long edge of the WebP an upload is shrunk to. */
  imageMaxEdgePx: number;
}
