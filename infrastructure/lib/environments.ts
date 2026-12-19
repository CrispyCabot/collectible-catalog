import type { AppEnvironment } from './AppEnvironment.js';
import { PROJECT_TAG } from './tags.js';

/** Production owns this zone; dev adds its records to it. */
export const HOSTED_ZONE_NAME = 'collectible-catalog.chrisbridewell.dev';
export const HOSTED_ZONE_ID_PARAMETER = `/${PROJECT_TAG}/dns/hosted-zone-id`;

export const PRODUCTION: AppEnvironment = {
  name: 'prd',
  stackName: 'CollectibleCatalog',
  domainName: HOSTED_ZONE_NAME,
  parameterPrefix: '/collectible-catalog',
  names: {
    catalogTable: 'CollectibleCatalog',
    lookupsTable: 'CollectibleCatalogLookups',
    imagesBucket: `${PROJECT_TAG}-images`,
    refreshFunction: `${PROJECT_TAG}-lookup-refresh`,
    accountPurgeFunction: `${PROJECT_TAG}-account-purge`,
  },
  limits: {
    apiRateLimit: 20,
    apiBurstLimit: 40,
    apiReservedConcurrency: 5,
    refreshReservedConcurrency: 2,
    accountPurgeReservedConcurrency: 2,
    catalogTableMaxReadRequestUnits: 2000,
    catalogTableMaxWriteRequestUnits: 1000,
    lookupsTableMaxReadRequestUnits: 1000,
    lookupsTableMaxWriteRequestUnits: 500,
    feedbackHourlyLimit: 5,
    feedbackDailyLimit: 100,
  },
};

export const DEV: AppEnvironment = {
  name: 'dev',
  stackName: 'CollectibleCatalogDev',
  domainName: `dev.${HOSTED_ZONE_NAME}`,
  parameterPrefix: '/collectible-catalog-dev',
  names: {
    catalogTable: 'CollectibleCatalogDev',
    lookupsTable: 'CollectibleCatalogDevLookups',
    imagesBucket: `${PROJECT_TAG}-dev-images`,
    refreshFunction: `${PROJECT_TAG}-dev-lookup-refresh`,
    accountPurgeFunction: `${PROJECT_TAG}-dev-account-deletion`,
  },
  limits: {
    apiRateLimit: 5,
    apiBurstLimit: 10,
    apiReservedConcurrency: 2,
    // Two, so a refresh's self re-invocation starts while the current run finishes.
    refreshReservedConcurrency: 2,
    accountPurgeReservedConcurrency: 1,
    catalogTableMaxReadRequestUnits: 500,
    catalogTableMaxWriteRequestUnits: 250,
    lookupsTableMaxReadRequestUnits: 500,
    lookupsTableMaxWriteRequestUnits: 250,
    feedbackHourlyLimit: 5,
    feedbackDailyLimit: 20,
  },
};
