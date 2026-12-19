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
  /** Feedback and theme suggestions one client address may send per hour. */
  readonly feedbackHourlyLimit: number;
  /** Feedback and theme suggestions the whole app sends per day. */
  readonly feedbackDailyLimit: number;
}
