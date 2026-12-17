/** Accounts on the free plan that already hold more than its limits allow. */
export interface FreeLimitReport {
  freeAccounts: number;
  overCollections: number;
  overImages: number;
  withCollectionThemes: number;
  overAny: number;
}
