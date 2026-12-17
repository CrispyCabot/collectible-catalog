#!/usr/bin/env node
import { App } from 'aws-cdk-lib';
import { BootstrapStack } from '../lib/bootstrap-stack.js';
import { DEV, PRODUCTION } from '../lib/environments.js';
import { MainStack } from '../lib/main-stack.js';

const app = new App();
const env = {
  ...(process.env.CDK_DEFAULT_ACCOUNT ? { account: process.env.CDK_DEFAULT_ACCOUNT } : {}),
  region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
};

// Dev adds its records to the zone production creates, so production deploys first.
for (const environment of [PRODUCTION, DEV]) {
  new MainStack(app, environment.stackName, {
    stackName: environment.stackName,
    env,
    environment,
    useCustomDomain: true,
  });
}

new BootstrapStack(app, 'CollectibleCatalogBootstrap', {
  stackName: 'CollectibleCatalogBootstrap',
  env,
  githubOwner: 'CrispyCabot',
  githubRepo: 'collectible-catalog',
  githubOwnerId: '18431358',
  githubRepoId: '1475784608',
});
