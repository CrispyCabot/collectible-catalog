import { HelpArticleView } from '../components/HelpArticleView.js';
import { HomeIntro } from '../components/HomeIntro.js';
import { HELP_ARTICLES } from '../help/articles.js';
import { Help } from '../routes/Help.js';
import { Pricing } from '../routes/Pricing.js';
import type { PrerenderedPage } from './PrerenderedPage.js';
import { SITE_DESCRIPTION, SITE_NAME } from './site.js';

export const PAGES: PrerenderedPage[] = [
  {
    path: '/',
    title: `${SITE_NAME}: catalog everything you collect`,
    description: SITE_DESCRIPTION,
    content: <HomeIntro />,
    describesApp: true,
  },
  {
    path: '/pricing',
    title: `Free and Pro plans | ${SITE_NAME}`,
    description:
      'Collectible Catalog is free for one full collection. Pro adds up to 100 collections and more photos for $4 a month or $36 a year.',
    content: <Pricing />,
    describesApp: true,
  },
  {
    path: '/help',
    title: `Help | ${SITE_NAME}`,
    description: 'How to catalog a collection, track its value, keep a wish list, share it and move it to or from a spreadsheet.',
    content: <Help />,
    describesApp: false,
  },
  ...HELP_ARTICLES.map((article) => ({
    path: `/help/${article.slug}`,
    title: `${article.title} | ${SITE_NAME}`,
    description: article.summary,
    content: <HelpArticleView article={article} />,
    describesApp: false,
  })),
];
