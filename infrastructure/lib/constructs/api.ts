import { Duration, RemovalPolicy, Stack, Tags } from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, type NodejsFunctionProps } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECT_TAG } from '../tags.js';
import type { ApiConstructProps } from './ApiConstructProps.js';

export const REFRESH_FUNCTION_NAME = 'collectible-catalog-lookup-refresh';
export const API_RATE_LIMIT = 20;
export const API_BURST_LIMIT = 40;
export const API_RESERVED_CONCURRENCY = 5;
// Two, so a refresh's self re-invocation starts while the current run finishes.
export const REFRESH_RESERVED_CONCURRENCY = 2;
export const ACCOUNT_PURGE_FUNCTION_NAME = `${PROJECT_TAG}-account-purge`;
export const ACCOUNT_PURGE_RESERVED_CONCURRENCY = 2;
export const ACCOUNT_DELETION_FUNCTION_NAME = 'account-deletion';

// Native, so it is installed for the Lambda's platform rather than bundled.
const SHARP_VERSION = (
  JSON.parse(
    readFileSync(join(dirname(createRequire(import.meta.url).resolve('sharp')), '..', 'package.json'), 'utf8'),
  ) as { version: string }
).version;

function functionDefaults(scope: Construct, id: string, entry: string, logGroupName?: string): NodejsFunctionProps {
  return {
    entry: fileURLToPath(new URL(`../../../api/src/${entry}`, import.meta.url)),
    handler: 'handler',
    runtime: lambda.Runtime.NODEJS_24_X,
    architecture: lambda.Architecture.ARM_64,
    logGroup: new logs.LogGroup(scope, `${id}LogGroup`, {
      ...(logGroupName === undefined ? {} : { logGroupName }),
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    }),
    bundling: { minify: true, sourceMap: true },
  };
}

export class ApiConstruct extends Construct {
  readonly httpApi: apigwv2.HttpApi;
  readonly fn: NodejsFunction;
  readonly refreshFn: NodejsFunction;
  readonly purgeFn: NodejsFunction;
  readonly domain: apigwv2.DomainName | undefined;

  constructor(scope: Construct, id: string, props: ApiConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'api');

    const environment = {
      TABLE_NAME: props.table.tableName,
      LOOKUPS_TABLE_NAME: props.lookupsTable.tableName,
      NODE_OPTIONS: '--enable-source-maps',
    };

    const apiDefaults = functionDefaults(this, 'Fn', 'lambda.ts');
    this.fn = new NodejsFunction(this, 'Fn', {
      ...apiDefaults,
      bundling: {
        ...apiDefaults.bundling,
        externalModules: ['sharp'],
        commandHooks: {
          beforeBundling: () => [],
          beforeInstall: () => [],
          afterBundling: (_inputDir, outputDir) => [
            `npm install --prefix "${outputDir}" --no-save --no-package-lock --no-audit --no-fund --os=linux --cpu=arm64 --libc=glibc sharp@${SHARP_VERSION}`,
          ],
        },
      },
      memorySize: 1024,
      timeout: Duration.seconds(29),
      reservedConcurrentExecutions: API_RESERVED_CONCURRENCY,
      environment: {
        ...environment,
        LOOKUP_REFRESH_FN: REFRESH_FUNCTION_NAME,
        ACCOUNT_DELETION_FUNCTION: ACCOUNT_DELETION_FUNCTION_NAME,
      },
    });
    props.table.grantReadWriteData(this.fn);
    props.lookupsTable.grantReadWriteData(this.fn);

    this.refreshFn = new NodejsFunction(this, 'RefreshFn', {
      ...functionDefaults(this, 'RefreshFn', 'lookups/refresh.ts'),
      functionName: REFRESH_FUNCTION_NAME,
      memorySize: 512,
      timeout: Duration.minutes(15),
      reservedConcurrentExecutions: REFRESH_RESERVED_CONCURRENCY,
      environment,
    });
    props.lookupsTable.grantReadWriteData(this.refreshFn);

    const stack = Stack.of(this);
    const refreshArn = `arn:${stack.partition}:lambda:${stack.region}:${stack.account}:function:${REFRESH_FUNCTION_NAME}`;
    const invokeRefresh = new iam.PolicyStatement({ actions: ['lambda:InvokeFunction'], resources: [refreshArn] });
    this.fn.addToRolePolicy(invokeRefresh);
    this.refreshFn.addToRolePolicy(invokeRefresh);
    this.fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['lambda:InvokeFunction'],
        resources: [`arn:${stack.partition}:lambda:${stack.region}:${stack.account}:function:${ACCOUNT_DELETION_FUNCTION_NAME}`],
      }),
    );

    this.purgeFn = new NodejsFunction(this, 'PurgeFn', {
      ...functionDefaults(this, 'PurgeFn', 'account/purge.ts', `/aws/lambda/${ACCOUNT_PURGE_FUNCTION_NAME}`),
      functionName: ACCOUNT_PURGE_FUNCTION_NAME,
      memorySize: 256,
      timeout: Duration.seconds(20),
      reservedConcurrentExecutions: ACCOUNT_PURGE_RESERVED_CONCURRENCY,
      environment: { TABLE_NAME: props.table.tableName, NODE_OPTIONS: '--enable-source-maps' },
    });
    props.table.grant(this.purgeFn, 'dynamodb:Query', 'dynamodb:GetItem', 'dynamodb:DeleteItem', 'dynamodb:BatchWriteItem');
    new ssm.StringParameter(this, 'PurgerRegistration', {
      parameterName: `/core/account-deletion/purgers/${PROJECT_TAG}`,
      stringValue: this.purgeFn.functionName,
      description: 'Collectible Catalog account purge Lambda, run by the shared account-deletion Lambda',
    });

    if (props.domainName !== undefined && props.certificate !== undefined) {
      this.domain = new apigwv2.DomainName(this, 'DomainName', {
        domainName: props.domainName,
        certificate: props.certificate,
      });
    }

    this.httpApi = new apigwv2.HttpApi(this, 'HttpApi', {
      ...(this.domain === undefined ? {} : { defaultDomainMapping: { domainName: this.domain } }),
      defaultIntegration: new HttpLambdaIntegration('DefaultIntegration', this.fn),
    });
    const stage = this.httpApi.defaultStage?.node.defaultChild as apigwv2.CfnStage;
    stage.defaultRouteSettings = { throttlingRateLimit: API_RATE_LIMIT, throttlingBurstLimit: API_BURST_LIMIT };
  }
}
