export interface RestoreResult {
  collections: number;
  items: number;
  /** Names of collections left out because the plan's collection limit was reached. */
  skippedCollections: string[];
  /** Photos left out because the plan's photo limit was reached. */
  droppedPhotos: number;
}
