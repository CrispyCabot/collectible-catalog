import type * as acm from 'aws-cdk-lib/aws-certificatemanager';
import type * as cognito from 'aws-cdk-lib/aws-cognito';
import type * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import type { AppEnvironment } from '../AppEnvironment.js';

export interface ApiConstructProps {
  readonly environment: AppEnvironment;
  readonly table: dynamodb.TableV2;
  readonly lookupsTable: dynamodb.TableV2;
  /** Dev's own pool. Given one, the purge Lambda also deletes the user from it and the API invokes it directly. */
  readonly ownUserPool?: cognito.IUserPool;
  readonly domainName?: string;
  readonly certificate?: acm.ICertificate;
}
