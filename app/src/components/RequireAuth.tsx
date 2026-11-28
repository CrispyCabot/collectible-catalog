import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthProvider.js';
import { SignIn } from '../auth/SignIn.js';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  if (status === 'loading') return <p className="notice">Restoring your session…</p>;
  if (status === 'signed-out') return <SignIn />;
  return <>{children}</>;
}
