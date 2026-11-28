import { Navigate, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthProvider.js';
import { SignIn } from '../auth/SignIn.js';

export function SignInPage() {
  const { status } = useAuth();
  const [params] = useSearchParams();
  const next = params.get('next');

  if (status === 'loading') return <p className="notice">Loading…</p>;
  if (status === 'signed-in') {
    return <Navigate to={next?.startsWith('/') === true && !next.startsWith('//') ? next : '/collections'} replace />;
  }
  return <SignIn initialStep={params.get('mode') === 'signup' ? 'signUp' : 'signIn'} />;
}
