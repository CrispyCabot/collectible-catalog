export interface ImageRecord {
  imageId: string;
  imageKey: string;
  /** Collections with an item using the image. Empty until an item is saved with it. */
  collectionIds: string[];
  bytes: number;
  createdAt: string;
}
