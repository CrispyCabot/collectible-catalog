import { ConsentSettingsButton } from '@chrisbridewell/analytics';
import { Link } from 'react-router';
import { analyticsBuiltIn } from './Analytics.js';

export function SiteFooter() {
  return (
    <footer className="site-footer muted">
      <Link to="/credits">Credits</Link>
      {analyticsBuiltIn && <ConsentSettingsButton className="site-footer__button" />}
    </footer>
  );
}
