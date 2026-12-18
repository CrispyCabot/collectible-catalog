import { Link } from 'react-router';
import type { HelpArticle } from '../help/HelpArticle.js';

export function HelpArticleView({ article }: { article: HelpArticle }) {
  return (
    <main className="page page--narrow">
      <p>
        <Link to="/help">Help</Link>
      </p>
      <h1>{article.title}</h1>
      {article.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <div className="actions">
        <Link className="btn btn--primary" to="/sign-in?mode=signup">
          Start your free catalog
        </Link>
        <Link className="btn" to="/help">
          More help
        </Link>
      </div>
    </main>
  );
}
