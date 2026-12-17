export interface EnvironmentLimits {
  readonly apiRateLimit: number;
  readonly apiBurstLimit: number;
  readonly apiReservedConcurrency: number;
  readonly refreshReservedConcurrency: number;
  readonly accountPurgeReservedConcurrency: number;
  readonly catalogTableMaxReadRequestUnits: number;
  readonly catalogTableMaxWriteRequestUnits: number;
  readonly lookupsTableMaxReadRequestUnits: number;
  readonly lookupsTableMaxWriteRequestUnits: number;
}
