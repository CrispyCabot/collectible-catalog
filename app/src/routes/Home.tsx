import { Navigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider.js';
import { HomeIntro } from '../components/HomeIntro.js';
import { hasLocalData } from '../local/deviceCatalog.js';
import { Browse } from './Browse.js';

export function Home() {
  const { status } = useAuth();
  if (status === 'signed-in' || (status === 'signed-out' && hasLocalData())) return <Navigate to="/collections" replace />;

  return (
    <>
      <HomeIntro />
      <Browse />
    </>
  );
}
