import { LOOKUP_SUGGESTION_PATH } from '@cc/shared';
import { Link } from 'react-router';

export function SuggestLookupLink() {
  return (
    <Link to={LOOKUP_SUGGESTION_PATH} className="btn btn--small">
      Suggest a lookup
    </Link>
  );
}
