export interface DevAuthConstructProps {
  readonly poolName: string;
  /** The API's /oauth/callback, where Cognito returns AI assistant sign-ins. */
  readonly mcpCallbackUrl: string;
}
