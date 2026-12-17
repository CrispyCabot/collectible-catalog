import type * as acm from 'aws-cdk-lib/aws-certificatemanager';
import type { AppEnvironment } from '../AppEnvironment.js';

export interface WebConstructProps {
  readonly environment: AppEnvironment;
  /** Pages allowed to post uploads straight to the images bucket. */
  readonly uploadOrigins: string[];
  readonly domainName?: string;
  readonly certificate?: acm.ICertificate;
}
