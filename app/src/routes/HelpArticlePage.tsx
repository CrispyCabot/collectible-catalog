import { Navigate, useParams } from 'react-router';
import { HelpArticleView } from '../components/HelpArticleView.js';
import { findHelpArticle } from '../help/articles.js';

export function HelpArticlePage() {
  const article = findHelpArticle(useParams().slug ?? '');
  if (article === undefined) return <Navigate to="/help" replace />;
  return <HelpArticleView article={article} />;
}
