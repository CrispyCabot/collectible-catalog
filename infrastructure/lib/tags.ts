import { Tags } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

export const PROJECT_TAG = 'collectible-catalog';
export const ENVIRONMENT_TAG = 'prd';

export function applyStandardTags(scope: Construct): void {
  Tags.of(scope).add('project', PROJECT_TAG);
  Tags.of(scope).add('environment', ENVIRONMENT_TAG);
}
