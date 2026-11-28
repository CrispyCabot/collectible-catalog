import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider.js';
import { Browse } from './Browse.js';

export function Home() {
  const { status } = useAuth();
  if (status === 'signed-in') return <Navigate to="/collections" replace />;

  return (
    <>
      <section className="hero">
        <h1>Catalog everything you collect</h1>
        <p>
          Dolls, bobbleheads, cards, guitars, or anything else. Track what you own and what you are hunting for, add your own
          fields, and share a collection when you are proud of it.
        </p>
        <div className="actions">
          <Link className="btn btn--primary" to="/sign-in?mode=signup">
            Create an account
          </Link>
          <Link className="btn" to="/sign-in">
            Sign in
          </Link>
        </div>
      </section>
      <Browse />
    </>
  );
}
