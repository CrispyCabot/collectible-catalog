import type { AuthStatus } from '@chrisbridewell/auth';

export interface AuthValue {
  status: AuthStatus;
  accessToken: string | null;
  signOut: () => Promise<void>;
}
