import type * as acm from 'aws-cdk-lib/aws-certificatemanager';
import type * as dynamodb from 'aws-cdk-lib/aws-dynamodb';

export interface ApiConstructProps {
  readonly table: dynamodb.TableV2;
  readonly lookupsTable: dynamodb.TableV2;
  readonly domainName?: string;
  readonly certificate?: acm.ICertificate;
}
