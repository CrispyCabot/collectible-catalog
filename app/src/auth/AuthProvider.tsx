import { CognitoAuthProvider, useCognitoAuth } from '@chrisbridewell/auth';
import { useMemo, type ReactNode } from 'react';
import { getConfig } from '../config.js';
import type { AuthValue } from './AuthValue.js';

export function AuthProvider({ children }: { children: ReactNode }) {
  const { userPoolId, userPoolClientId } = getConfig();
  return <CognitoAuthProvider config={{ userPoolId, userPoolClientId }}>{children}</CognitoAuthProvider>;
}

export function useAuth(): AuthValue {
  const auth = useCognitoAuth();
  return useMemo(
    () => ({ status: auth.status, accessToken: auth.session?.accessToken ?? null, signOut: auth.signOut }),
    [auth],
  );
}
