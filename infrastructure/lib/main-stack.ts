import { CfnOutput, Fn, Stack, Tags } from 'aws-cdk-lib';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import type { Construct } from 'constructs';
import type { MainStackProps } from './MainStackProps.js';
import { ApiConstruct } from './constructs/api.js';
import { AuthConstruct } from './constructs/auth.js';
import { DataConstruct } from './constructs/data.js';
import { DevAuthConstruct } from './constructs/dev-auth.js';
import { WebConstruct } from './constructs/web.js';
import { HOSTED_ZONE_ID_PARAMETER, HOSTED_ZONE_NAME } from './environments.js';
import { applyStandardTags, PROJECT_TAG } from './tags.js';

/** Undefined for the zone apex, which is where production lives. */
function recordNameInZone(domainName: string): string | undefined {
  return domainName === HOSTED_ZONE_NAME ? undefined : domainName.slice(0, -(HOSTED_ZONE_NAME.length + 1));
}

export class MainStack extends Stack {
  constructor(scope: Construct, id: string, props: MainStackProps) {
    super(scope, id, props);
    const { environment } = props;
    const isProduction = environment.name === 'prd';
    const domainName = environment.domainName;
    const apiDomainName = `api.${domainName}`;
    applyStandardTags(this, environment.name);

    const data = new DataConstruct(this, 'Data', { environment });

    const zone = isProduction ? this.createZone() : this.importZone();

    const certificate = props.useCustomDomain
      ? new acm.Certificate(this, 'Certificate', {
          domainName: domainName,
          subjectAlternativeNames: [apiDomainName],
          validation: acm.CertificateValidation.fromDns(zone),
        })
      : undefined;
    if (certificate !== undefined) Tags.of(certificate).add('component', 'dns');

    const web = new WebConstruct(this, 'Web', {
      environment,
      uploadOrigins: [`https://${domainName}`, 'https://localhost', 'http://localhost:5173'],
      ...(certificate === undefined ? {} : { domainName: domainName, certificate }),
    });
    const distributionUrl = `https://${web.distribution.distributionDomainName}`;
    const webUrl = props.useCustomDomain ? `https://${domainName}` : distributionUrl;

    const mcpCallbackUrl = `https://${apiDomainName}/oauth/callback`;
    const auth = isProduction
      ? new AuthConstruct(this, 'Auth', {
          webOrigins: [...new Set([webUrl, distributionUrl]), 'http://localhost:5173'],
          mcpCallbackUrl,
        })
      : new DevAuthConstruct(this, 'Auth', { poolName: `${PROJECT_TAG}-dev-users`, mcpCallbackUrl });
    Tags.of(auth).add('component', 'auth');

    const api = new ApiConstruct(this, 'Api', {
      environment,
      ...(auth instanceof DevAuthConstruct ? { ownUserPool: auth.userPool } : {}),
      table: data.table,
      lookupsTable: data.lookupsTable,
      ...(certificate === undefined ? {} : { domainName: apiDomainName, certificate }),
    });
    const apiUrl = api.domain === undefined ? api.httpApi.apiEndpoint : `https://${apiDomainName}`;

    api.fn.addEnvironment('USER_POOL_ID', auth.userPoolId);
    api.fn.addEnvironment('USER_POOL_CLIENT_ID', auth.client.userPoolClientId);
    api.fn.addEnvironment('ADMIN_GROUP', auth.adminGroup);
    api.fn.addEnvironment('WEB_ORIGIN', webUrl);

    const paddleApiKeyParameter = `${environment.parameterPrefix}/paddle/api-key`;
    const paddleWebhookSecretParameter = `${environment.parameterPrefix}/paddle/webhook-secret`;
    api.fn.addEnvironment('PADDLE_ENVIRONMENT', process.env.PADDLE_ENVIRONMENT === 'production' ? 'production' : 'sandbox');
    api.fn.addEnvironment('PADDLE_PRO_PRODUCT_ID', process.env.PADDLE_PRO_PRODUCT_ID ?? '');
    api.fn.addEnvironment('PADDLE_PRICE_MONTHLY', process.env.PADDLE_PRICE_MONTHLY ?? '');
    api.fn.addEnvironment('PADDLE_PRICE_YEARLY', process.env.PADDLE_PRICE_YEARLY ?? '');
    api.fn.addEnvironment('PADDLE_API_KEY_PARAMETER', paddleApiKeyParameter);
    api.fn.addEnvironment('PADDLE_WEBHOOK_SECRET_PARAMETER', paddleWebhookSecretParameter);
    api.fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ssm:GetParameters'],
        resources: [paddleApiKeyParameter, paddleWebhookSecretParameter].map((name) =>
          this.formatArn({ service: 'ssm', resource: 'parameter', resourceName: name.slice(1) }),
        ),
      }),
    );
    api.fn.addEnvironment('IMAGES_BUCKET', web.imagesBucket.bucketName);
    api.fn.addEnvironment('IMAGE_BASE_URL', distributionUrl);
    api.fn.addEnvironment('API_ORIGIN', apiUrl);
    api.fn.addEnvironment('COGNITO_DOMAIN', auth.cognitoDomain);
    api.fn.addEnvironment('MCP_CLIENT_ID', auth.connectorClient.userPoolClientId);
    api.refreshFn.addEnvironment('IMAGES_BUCKET', web.imagesBucket.bucketName);
    web.imagesBucket.grantPut(api.fn, 'incoming/*');
    web.imagesBucket.grantRead(api.fn, 'incoming/*');
    web.imagesBucket.grantDelete(api.fn, 'incoming/*');
    web.imagesBucket.grantPut(api.fn, 'uploads/*');
    web.imagesBucket.grantDelete(api.fn, 'uploads/*');
    web.imagesBucket.grantReadWrite(api.refreshFn);
    api.purgeFn.addEnvironment('IMAGES_BUCKET', web.imagesBucket.bucketName);
    web.imagesBucket.grantDelete(api.purgeFn, 'incoming/*');
    web.imagesBucket.grantDelete(api.purgeFn, 'uploads/*');
    api.purgeFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['s3:ListBucketVersions'],
        resources: [web.imagesBucket.bucketArn],
        conditions: { StringLike: { 's3:prefix': ['incoming/*', 'uploads/*'] } },
      }),
    );

    if (api.domain !== undefined) {
      const toDistribution = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(web.distribution));
      const appRecordName = recordNameInZone(domainName);
      const appRecord = appRecordName === undefined ? {} : { recordName: appRecordName };
      new route53.ARecord(this, 'AppAlias', { zone, target: toDistribution, ...appRecord });
      new route53.AaaaRecord(this, 'AppAliasV6', { zone, target: toDistribution, ...appRecord });
      new route53.ARecord(this, 'ApiAlias', {
        zone,
        recordName: appRecordName === undefined ? 'api' : `api.${appRecordName}`,
        target: route53.RecordTarget.fromAlias(
          new targets.ApiGatewayv2DomainProperties(api.domain.regionalDomainName, api.domain.regionalHostedZoneId),
        ),
      });
    }

    new CfnOutput(this, 'ApiUrl', { value: apiUrl });
    new CfnOutput(this, 'WebUrl', { value: webUrl });
    new CfnOutput(this, 'ImageBaseUrl', { value: distributionUrl });
    new CfnOutput(this, 'TableName', { value: data.table.tableName });
    new CfnOutput(this, 'LookupsTableName', { value: data.lookupsTable.tableName });
    new CfnOutput(this, 'ImagesBucketName', { value: web.imagesBucket.bucketName });
    new CfnOutput(this, 'WebBucketName', { value: web.webBucket.bucketName });
    new CfnOutput(this, 'DistributionId', { value: web.distribution.distributionId });
    new CfnOutput(this, 'UserPoolId', { value: auth.userPoolId });
    new CfnOutput(this, 'UserPoolClientId', { value: auth.client.userPoolClientId });
    new CfnOutput(this, 'McpConnectorUrl', { value: `${apiUrl}/mcp` });
    new CfnOutput(this, 'RefreshFunctionName', { value: api.refreshFn.functionName });
    new CfnOutput(this, 'AccountPurgeFunctionName', { value: api.purgeFn.functionName });
    new CfnOutput(this, 'CustomDomainEnabled', { value: String(props.useCustomDomain) });
  }

  /** Its id goes to SSM so the dev stack can add records without a synth-time lookup. */
  private createZone(): route53.IHostedZone {
    const zone = new route53.PublicHostedZone(this, 'Zone', { zoneName: HOSTED_ZONE_NAME });
    Tags.of(zone).add('component', 'dns');

    const zoneIdParameter = new ssm.StringParameter(this, 'ZoneIdParameter', {
      parameterName: HOSTED_ZONE_ID_PARAMETER,
      stringValue: zone.hostedZoneId,
      description: 'Hosted zone the collectible catalog dev stack adds its records to',
    });
    Tags.of(zoneIdParameter).add('component', 'dns');

    new CfnOutput(this, 'ZoneNameServers', {
      description: 'Add these as NS records for host "collectible-catalog" at the registrar',
      value: Fn.join(', ', zone.hostedZoneNameServers ?? []),
    });
    return zone;
  }

  private importZone(): route53.IHostedZone {
    return route53.HostedZone.fromHostedZoneAttributes(this, 'Zone', {
      hostedZoneId: ssm.StringParameter.valueForStringParameter(this, HOSTED_ZONE_ID_PARAMETER),
      zoneName: HOSTED_ZONE_NAME,
    });
  }
}
