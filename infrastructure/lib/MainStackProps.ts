import type { StackProps } from 'aws-cdk-lib';
import type { AppEnvironment } from './AppEnvironment.js';

export interface MainStackProps extends StackProps {
  readonly environment: AppEnvironment;
  // Leave false until the zone's NS records are delegated at the registrar, or the certificate can never validate.
  readonly useCustomDomain: boolean;
}
