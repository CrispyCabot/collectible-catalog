import { RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

const keyed = {
  partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
  sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
  billing: dynamodb.Billing.onDemand(),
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
      removalPolicy: RemovalPolicy.RETAIN,
      timeToLiveAttribute: 'expiresAt',
      globalSecondaryIndexes: [
        {
          indexName: 'GSI1',
          partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
          sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
          projectionType: dynamodb.ProjectionType.ALL,
        },
      ],
    });

    // Rebuilt from its sources by an admin refresh, so it is safe to drop with the stack.
    this.lookupsTable = new dynamodb.TableV2(this, 'LookupsTable', {
      ...keyed,
      tableName: 'CollectibleCatalogLookups',
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }
}
