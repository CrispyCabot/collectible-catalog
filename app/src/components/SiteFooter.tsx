import { ConsentSettingsButton } from '@chrisbridewell/analytics';
import { Link } from 'react-router';
import { isAndroidApp } from '../native.js';
import { analyticsBuiltIn } from './Analytics.js';
import { COPYRIGHT_URL, PRIVACY_URL, REFUNDS_URL, TERMS_URL } from './legalLinks.js';

export function SiteFooter() {
  return (
    <footer className="site-footer muted">
      {!isAndroidApp && <Link to="/pricing">Pricing</Link>}
      <Link to="/help">Help</Link>
      <Link to="/feedback">Feedback</Link>
      <a href={TERMS_URL}>Terms</a>
      {!isAndroidApp && <a href={REFUNDS_URL}>Refunds</a>}
      <a href={PRIVACY_URL}>Privacy</a>
      <a href={COPYRIGHT_URL}>Copyright</a>
      <Link to="/credits">Credits</Link>
      {analyticsBuiltIn && <ConsentSettingsButton className="site-footer__button" />}
    </footer>
  );
}
