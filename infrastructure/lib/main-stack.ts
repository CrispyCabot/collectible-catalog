import { CfnOutput, Fn, Stack, Tags } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import type { Construct } from 'constructs';
import type { MainStackProps } from './MainStackProps.js';
import { ApiConstruct } from './constructs/api.js';
import { AuthConstruct } from './constructs/auth.js';
import { DataConstruct } from './constructs/data.js';
import { WebConstruct } from './constructs/web.js';
import { applyStandardTags } from './tags.js';

export const DOMAIN_NAME = 'collectible-catalog.chrisbridewell.dev';
export const API_DOMAIN_NAME = `api.${DOMAIN_NAME}`;

export class MainStack extends Stack {
  constructor(scope: Construct, id: string, props: MainStackProps) {
    super(scope, id, props);
    applyStandardTags(this);

    const data = new DataConstruct(this, 'Data');

    const zone = new route53.PublicHostedZone(this, 'Zone', { zoneName: DOMAIN_NAME });
    Tags.of(zone).add('component', 'dns');

    const certificate = props.useCustomDomain
      ? new acm.Certificate(this, 'Certificate', {
          domainName: DOMAIN_NAME,
          subjectAlternativeNames: [API_DOMAIN_NAME],
          validation: acm.CertificateValidation.fromDns(zone),
        })
      : undefined;
    if (certificate !== undefined) Tags.of(certificate).add('component', 'dns');

    const web = new WebConstruct(this, 'Web', certificate === undefined ? {} : { domainName: DOMAIN_NAME, certificate });
    const distributionUrl = `https://${web.distribution.distributionDomainName}`;
    const webUrl = props.useCustomDomain ? `https://${DOMAIN_NAME}` : distributionUrl;

    const auth = new AuthConstruct(this, 'Auth', {
      webOrigins: [...new Set([webUrl, distributionUrl]), 'http://localhost:5173'],
      mcpCallbackUrl: `https://${API_DOMAIN_NAME}/oauth/callback`,
    });
    Tags.of(auth).add('component', 'auth');

    const api = new ApiConstruct(this, 'Api', {
      table: data.table,
      lookupsTable: data.lookupsTable,
      ...(certificate === undefined ? {} : { domainName: API_DOMAIN_NAME, certificate }),
    });
    const apiUrl = api.domain === undefined ? api.httpApi.apiEndpoint : `https://${API_DOMAIN_NAME}`;

    api.fn.addEnvironment('USER_POOL_ID', auth.userPoolId);
    api.fn.addEnvironment('USER_POOL_CLIENT_ID', auth.client.userPoolClientId);
    api.fn.addEnvironment('ADMIN_GROUP', auth.adminGroup);
    api.fn.addEnvironment('WEB_ORIGIN', webUrl);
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
      new route53.ARecord(this, 'AppAlias', { zone, target: toDistribution });
      new route53.AaaaRecord(this, 'AppAliasV6', { zone, target: toDistribution });
      new route53.ARecord(this, 'ApiAlias', {
        zone,
        recordName: 'api',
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
    new CfnOutput(this, 'ZoneNameServers', {
      description: 'Add these as NS records for host "collectible-catalog" at the registrar',
      value: Fn.join(', ', zone.hostedZoneNameServers ?? []),
    });
    new CfnOutput(this, 'CustomDomainEnabled', { value: String(props.useCustomDomain) });
  }
}
