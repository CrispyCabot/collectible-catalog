import { Duration, Fn, RemovalPolicy, Stack } from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import { Construct } from 'constructs';
import type { DevAuthConstructProps } from './DevAuthConstructProps.js';

/**
 * Dev's own sign-in, so test accounts never reach the shared pool every live
 * app signs in with. Settings match the shared pool in chrisbridewell-infrastructure.
 */
export class DevAuthConstruct extends Construct {
  readonly userPool: cognito.UserPool;
  readonly userPoolId: string;
  readonly adminGroup = 'admin';
  readonly client: cognito.UserPoolClient;
  readonly connectorClient: cognito.UserPoolClient;
  readonly cognitoDomain: string;

  constructor(scope: Construct, id: string, props: DevAuthConstructProps) {
    super(scope, id);

    this.userPool = new cognito.UserPool(this, 'UserPool', {
      userPoolName: props.poolName,
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: { email: { required: true, mutable: true } },
      passwordPolicy: {
        minLength: 12,
        requireDigits: true,
        requireLowercase: true,
        requireUppercase: true,
        requireSymbols: false,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      mfa: cognito.Mfa.OFF,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    this.userPoolId = this.userPool.userPoolId;

    this.client = this.userPool.addClient('WebClient', {
      generateSecret: false,
      authFlows: { userSrp: true },
      disableOAuth: true,
      preventUserExistenceErrors: true,
      refreshTokenValidity: Duration.days(365),
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
    });

    this.connectorClient = this.userPool.addClient('ClaudeConnectorClient', {
      generateSecret: false,
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL, cognito.OAuthScope.PROFILE],
        callbackUrls: [props.mcpCallbackUrl],
      },
      preventUserExistenceErrors: true,
      refreshTokenValidity: Duration.days(90),
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
    });

    // Domain prefixes are public and globally unique, so the suffix comes from the stack's UUID.
    const stackUuid = Fn.select(2, Fn.split('/', Stack.of(this).stackId));
    const hostedDomain = `${props.poolName}-${Fn.select(4, Fn.split('-', stackUuid))}`;
    this.userPool.addDomain('Domain', { cognitoDomain: { domainPrefix: hostedDomain } });
    this.cognitoDomain = `https://${hostedDomain}.auth.${Stack.of(this).region}.amazoncognito.com`;

    for (const [constructId, groupName] of [['AdminGroup', this.adminGroup], ['ProGroup', 'pro']] as const) {
      new cognito.CfnUserPoolGroup(this, constructId, {
        userPoolId: this.userPool.userPoolId,
        groupName,
        description: `Same meaning as the shared pool's ${groupName} group. Assign members in the AWS console only.`,
      });
    }
  }
}
