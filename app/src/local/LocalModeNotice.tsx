import { Link } from 'react-router';

/** Shown while signed out, so nobody mistakes a device-only collection for one that is backed up. */
export function LocalModeNotice({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="muted local-notice--compact">
        Saved on this device only. <Link to="/sign-in?mode=signup">Create a free account</Link> to keep it safe and use it anywhere.
      </p>
    );
  }
  return (
    <div className="card local-notice">
      <p>
        <strong>Saved on this device only.</strong> Make a free account to keep your collection safe, use it on your other devices, share
        it and manage it from an AI assistant. Everything here moves into the account when you sign in.
      </p>
      <div className="actions">
        <Link className="btn btn--primary btn--small" to="/sign-in?mode=signup">
          Create a free account
        </Link>
        <Link className="btn btn--small" to="/sign-in">
          Sign in
        </Link>
      </div>
    </div>
  );
}
