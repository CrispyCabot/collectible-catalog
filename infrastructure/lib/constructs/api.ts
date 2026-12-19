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

/** The shared pool's deletion Lambda, owned by chrisbridewell-infrastructure. */
export const SHARED_ACCOUNT_DELETION_FUNCTION_NAME = 'account-deletion';

/** chrisbridewell.dev is a verified SES identity in chrisbridewell-infrastructure, which forwards this inbox to the owner. */
const FEEDBACK_DOMAIN = 'chrisbridewell.dev';
const FEEDBACK_FROM_ADDRESS = `feedback@${FEEDBACK_DOMAIN}`;
const FEEDBACK_TO = `collectiblecatalog@${FEEDBACK_DOMAIN}`;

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

    const { names, limits } = props.environment;
    const ownPool = props.ownUserPool;
    const accountDeletionFunctionName = ownPool === undefined ? SHARED_ACCOUNT_DELETION_FUNCTION_NAME : names.accountPurgeFunction;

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
      reservedConcurrentExecutions: limits.apiReservedConcurrency,
      environment: {
        ...environment,
        LOOKUP_REFRESH_FN: names.refreshFunction,
        ACCOUNT_DELETION_FUNCTION: accountDeletionFunctionName,
        FEEDBACK_FROM: `Collectible Catalog <${FEEDBACK_FROM_ADDRESS}>`,
        FEEDBACK_TO,
        FEEDBACK_HOURLY_LIMIT: String(limits.feedbackHourlyLimit),
        FEEDBACK_DAILY_LIMIT: String(limits.feedbackDailyLimit),
      },
    });
    props.table.grantReadWriteData(this.fn);
    props.lookupsTable.grantReadWriteData(this.fn);

    this.refreshFn = new NodejsFunction(this, 'RefreshFn', {
      ...functionDefaults(this, 'RefreshFn', 'lookups/refresh.ts'),
      functionName: names.refreshFunction,
      memorySize: 512,
      timeout: Duration.minutes(15),
      reservedConcurrentExecutions: limits.refreshReservedConcurrency,
      environment,
    });
    props.lookupsTable.grantReadWriteData(this.refreshFn);

    const stack = Stack.of(this);
    const refreshArn = `arn:${stack.partition}:lambda:${stack.region}:${stack.account}:function:${names.refreshFunction}`;
    const invokeRefresh = new iam.PolicyStatement({ actions: ['lambda:InvokeFunction'], resources: [refreshArn] });
    this.fn.addToRolePolicy(invokeRefresh);
    this.refreshFn.addToRolePolicy(invokeRefresh);
    this.fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['lambda:InvokeFunction'],
        resources: [`arn:${stack.partition}:lambda:${stack.region}:${stack.account}:function:${accountDeletionFunctionName}`],
      }),
    );

    this.fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ses:SendEmail'],
        resources: [`arn:${stack.partition}:ses:${stack.region}:${stack.account}:identity/${FEEDBACK_DOMAIN}`],
        conditions: { StringEquals: { 'ses:FromAddress': FEEDBACK_FROM_ADDRESS } },
      }),
    );

    this.purgeFn = new NodejsFunction(this, 'PurgeFn', {
      ...functionDefaults(
        this,
        'PurgeFn',
        ownPool === undefined ? 'account/purge.ts' : 'account/devAccountDeletion.ts',
        `/aws/lambda/${names.accountPurgeFunction}`,
      ),
      functionName: names.accountPurgeFunction,
      memorySize: 256,
      timeout: Duration.seconds(20),
      reservedConcurrentExecutions: limits.accountPurgeReservedConcurrency,
      environment: { TABLE_NAME: props.table.tableName, NODE_OPTIONS: '--enable-source-maps' },
    });
    props.table.grant(this.purgeFn, 'dynamodb:Query', 'dynamodb:GetItem', 'dynamodb:DeleteItem', 'dynamodb:BatchWriteItem');
    if (ownPool === undefined) {
      new ssm.StringParameter(this, 'PurgerRegistration', {
        parameterName: `/core/account-deletion/purgers/${PROJECT_TAG}`,
        stringValue: this.purgeFn.functionName,
        description: 'Collectible Catalog account purge Lambda, run by the shared account-deletion Lambda',
      });
    } else {
      this.purgeFn.addEnvironment('USER_POOL_ID', ownPool.userPoolId);
      ownPool.grant(this.purgeFn, 'cognito-idp:AdminDeleteUser');
    }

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
    stage.defaultRouteSettings = { throttlingRateLimit: limits.apiRateLimit, throttlingBurstLimit: limits.apiBurstLimit };
  }
}
