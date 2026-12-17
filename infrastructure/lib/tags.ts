import { Tags } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

export const PROJECT_TAG = 'collectible-catalog';

export function applyStandardTags(scope: Construct, environment: 'prd' | 'dev'): void {
  Tags.of(scope).add('project', PROJECT_TAG);
  Tags.of(scope).add('environment', environment);
}
