import { RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

export const CATALOG_TABLE_MAX_READ_REQUEST_UNITS = 2000;
export const CATALOG_TABLE_MAX_WRITE_REQUEST_UNITS = 1000;
export const LOOKUPS_TABLE_MAX_READ_REQUEST_UNITS = 1000;
export const LOOKUPS_TABLE_MAX_WRITE_REQUEST_UNITS = 500;

const catalogMaxThroughput = {
  maxReadRequestUnits: CATALOG_TABLE_MAX_READ_REQUEST_UNITS,
  maxWriteRequestUnits: CATALOG_TABLE_MAX_WRITE_REQUEST_UNITS,
};

const keyed = {
  partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
  sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
  pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
} as const;

export class DataConstruct extends Construct {
  readonly table: dynamodb.TableV2;
  readonly lookupsTable: dynamodb.TableV2;

  constructor(scope: Construct, id: string) {
    super(scope, id);
    Tags.of(this).add('component', 'data');

    this.table = new dynamodb.TableV2(this, 'CatalogTable', {
      ...keyed,
      tableName: 'CollectibleCatalog',
      billing: dynamodb.Billing.onDemand(catalogMaxThroughput),
      removalPolicy: RemovalPolicy.RETAIN,
      timeToLiveAttribute: 'expiresAt',
      globalSecondaryIndexes: [
        {
          indexName: 'GSI1',
          partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
          sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
          projectionType: dynamodb.ProjectionType.ALL,
          ...catalogMaxThroughput,
        },
      ],
    });

    // Rebuilt from its sources by an admin refresh, so it is safe to drop with the stack.
    this.lookupsTable = new dynamodb.TableV2(this, 'LookupsTable', {
      ...keyed,
      tableName: 'CollectibleCatalogLookups',
      billing: dynamodb.Billing.onDemand({
        maxReadRequestUnits: LOOKUPS_TABLE_MAX_READ_REQUEST_UNITS,
        maxWriteRequestUnits: LOOKUPS_TABLE_MAX_WRITE_REQUEST_UNITS,
      }),
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }
}
