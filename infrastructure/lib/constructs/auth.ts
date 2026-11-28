import { Duration, Stack } from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import type { AuthConstructProps } from './AuthConstructProps.js';

// The pool belongs to the shared core infrastructure; this app only adds its own client.
export class AuthConstruct extends Construct {
  readonly userPoolId: string;
  readonly adminGroup: string;
  readonly client: cognito.UserPoolClient;
  readonly connectorClient: cognito.UserPoolClient;
  readonly cognitoDomain: string;

  constructor(scope: Construct, id: string, props: AuthConstructProps) {
    super(scope, id);
    this.userPoolId = ssm.StringParameter.valueForStringParameter(this, '/core/auth/user-pool-id');
    this.adminGroup = ssm.StringParameter.valueForStringParameter(this, '/core/auth/admin-group');
    const hostedDomain = ssm.StringParameter.valueForStringParameter(this, '/core/auth/hosted-domain');
    this.cognitoDomain = `https://${hostedDomain}.auth.${Stack.of(this).region}.amazoncognito.com`;
    const pool = cognito.UserPool.fromUserPoolId(this, 'ImportedPool', this.userPoolId);

    this.client = pool.addClient('WebClient', {
      generateSecret: false,
      authFlows: { userSrp: true },
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
        callbackUrls: props.webOrigins.map((o) => `${o}/callback`),
        logoutUrls: props.webOrigins,
      },
      preventUserExistenceErrors: true,
      refreshTokenValidity: Duration.days(365),
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
    });

    this.connectorClient = pool.addClient('ClaudeConnectorClient', {
      generateSecret: false,
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
        callbackUrls: ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'],
      },
      preventUserExistenceErrors: true,
      refreshTokenValidity: Duration.days(90),
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
    });
  }
}
