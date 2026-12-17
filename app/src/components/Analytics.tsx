import { ConsentBanner, startGoogleAnalytics, useScreenViews } from '@chrisbridewell/analytics';
import { useLocation } from 'react-router';

const measurementId: string | undefined = import.meta.env.VITE_GA_MEASUREMENT_ID;
if (measurementId) startGoogleAnalytics(measurementId);

export const analyticsBuiltIn = Boolean(measurementId);

const SCREENS = [
  '/',
  '/sign-in',
  '/delete-account',
  '/browse',
  '/credits',
  '/pricing',
  '/checkout',
  '/c/:id',
  '/collections',
  '/account',
] as const;

export function Analytics() {
  useScreenViews(useLocation().pathname, SCREENS);
  return analyticsBuiltIn ? (
    <ConsentBanner appName="Collectible Catalog" privacyUrl="https://chrisbridewell.dev/privacy#analytics" />
  ) : null;
}
