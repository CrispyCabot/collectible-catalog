import { Link, useMatch, useNavigate } from 'react-router';
import { useCollections, useMe } from '../api/queries.js';
import { useAuth } from '../auth/AuthProvider.js';
import { useThemeTokens } from '../theme/ThemeContext.js';

export function Masthead() {
  const { status, signOut } = useAuth();
  const tokens = useThemeTokens();
  const collections = useCollections();
  const me = useMe();
  const id = useMatch('/c/:id')?.params.id;
  const navigate = useNavigate();

  return (
    <header className="masthead">
      <Link className="masthead__brand" to="/">
        <span className="masthead__title">Collectible Catalog</span>
        {tokens.tagline !== '' && <span className="masthead__tagline">{tokens.tagline}</span>}
      </Link>
      {status !== 'loading' && (collections.data?.length ?? 0) > 0 && (
        <select
          className="masthead__switcher"
          aria-label="Switch collection"
          value={collections.data?.some((c) => c.id === id) === true ? id : ''}
          onChange={(e) => navigate(e.target.value === '' ? '/collections' : `/c/${e.target.value}`)}
        >
          <option value="">All collections</option>
          {collections.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      <span className="masthead__spacer" />
      <nav className="masthead__nav">
        <Link to="/browse">Browse</Link>
        {status === 'signed-in' ? (
          <>
            {me.data?.isAdmin === true && <Link to="/admin">Admin</Link>}
            <Link to="/account">Account</Link>
            <button type="button" className="btn btn--small" onClick={() => void signOut()}>
              Sign out
            </button>
          </>
        ) : (
          status === 'signed-out' && (
            <>
              <Link to="/collections">My collection</Link>
              <Link to="/account">Settings</Link>
              <Link to="/sign-in">Sign in</Link>
            </>
          )
        )}
      </nav>
    </header>
  );
}
