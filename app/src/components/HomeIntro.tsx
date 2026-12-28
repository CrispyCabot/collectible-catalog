import { Link } from 'react-router';

const FEATURES: [title: string, text: string][] = [
  ['Every kind of collection', 'Dolls, trading cards, figures, bobbleheads, records, guitars or anything else, with fields you define.'],
  ['Owned and wish list together', 'Mark what you have and what you are hunting for, and rank the wish list by what you want most.'],
  ['Values and value history', 'Record what each piece is worth and watch the total change over time.'],
  ['Share when you want to', 'Keep a collection private, share it by link, or list it publicly for other collectors.'],
  ['Spreadsheets and catalogs', 'Import and export CSV files, or fill in items from a built-in catalog.'],
  ['Web, Android and AI assistants', 'Use it in your browser, on Android, or by asking Claude, ChatGPT and other assistants.'],
];

export function HomeIntro() {
  return (
    <>
      <section className="hero">
        <h1>Catalog everything you collect</h1>
        <p>
          Collectible Catalog is a free app for keeping track of a collection: what you own, what you are hunting for, what it is worth, and
          photos of every piece. Add your own fields, and share a collection when you are proud of it. Start right away with no account:
          your collection is kept on your device until you make a free account.
        </p>
        <div className="actions">
          <Link className="btn btn--primary" to="/collections">
            Start a collection
          </Link>
          <Link className="btn" to="/sign-in?mode=signup">
            Create an account
          </Link>
          <Link className="btn" to="/sign-in">
            Sign in
          </Link>
        </div>
      </section>
      <section className="page features" aria-label="What you can do">
        <ul className="grid-2">
          {FEATURES.map(([title, text]) => (
            <li key={title} className="card">
              <h2>{title}</h2>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <p className="features__more">
          <Link to="/help">How it works</Link> · <Link to="/pricing">Free and Pro plans</Link>
        </p>
      </section>
    </>
  );
}
