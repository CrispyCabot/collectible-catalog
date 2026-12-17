import type { EnvironmentLimits } from './EnvironmentLimits.js';
import type { ResourceNames } from './ResourceNames.js';

export interface AppEnvironment {
  /** Also the `environment` tag. */
  readonly name: 'prd' | 'dev';
  readonly stackName: string;
  readonly domainName: string;
  readonly names: ResourceNames;
  readonly limits: EnvironmentLimits;
}
