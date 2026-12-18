import { Link } from 'react-router';
import { HELP_ARTICLES } from '../help/articles.js';

export function Help() {
  return (
    <main className="page page--narrow">
      <h1>Help</h1>
      <p>Answers to the questions collectors ask most about Collectible Catalog.</p>
      <ul className="stack help-list">
        {HELP_ARTICLES.map((article) => (
          <li key={article.slug}>
            <Link to={`/help/${article.slug}`}>{article.title}</Link>
            <p className="muted">{article.summary}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
