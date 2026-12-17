import { RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
import type { DataConstructProps } from './DataConstructProps.js';

export class DataConstruct extends Construct {
  readonly table: dynamodb.TableV2;
  readonly lookupsTable: dynamodb.TableV2;

  constructor(scope: Construct, id: string, props: DataConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'data');

    const { names, limits } = props.environment;
    const isProduction = props.environment.name === 'prd';
    const keyed = {
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: isProduction },
    } as const;
    const catalogMaxThroughput = {
      maxReadRequestUnits: limits.catalogTableMaxReadRequestUnits,
      maxWriteRequestUnits: limits.catalogTableMaxWriteRequestUnits,
    };

    this.table = new dynamodb.TableV2(this, 'CatalogTable', {
      ...keyed,
      tableName: names.catalogTable,
      billing: dynamodb.Billing.onDemand(catalogMaxThroughput),
      removalPolicy: isProduction ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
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
      tableName: names.lookupsTable,
      billing: dynamodb.Billing.onDemand({
        maxReadRequestUnits: limits.lookupsTableMaxReadRequestUnits,
        maxWriteRequestUnits: limits.lookupsTableMaxWriteRequestUnits,
      }),
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }
}
