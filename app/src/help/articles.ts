import type { HelpArticle } from './HelpArticle.js';

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: 'catalog-your-collection',
    title: 'How to catalog a collection',
    summary: 'Start a free catalog for dolls, cards, figures, records or anything else you collect.',
    paragraphs: [
      'Make a collection and give it a name, such as "Monster High dolls" or "Baseball cards". Each collection holds its own items. You can start without an account and make a free one later.',
      'Add an item with its name, a photo, how many you have, its value and any notes. Mark it Owned, Wish list or Not searching for, so one list covers what you have and what you are hunting for.',
      'Add your own fields to a collection when the basics are not enough: text, a list of choices you define, or a money amount. Every item in the collection gets them, and you can filter a collection by your choice lists.',
      'Everything works the same on the website, in the Android app and from an AI assistant, and the free plan covers one full collection.',
    ],
  },
  {
    slug: 'track-collection-value',
    title: 'How to track what your collection is worth',
    summary: 'Record a value for each item and see the total, and how it changes, over time.',
    paragraphs: [
      'Give any item a value in the currency you choose on your account page. The collection shows the total for everything you own.',
      'Each time you change a value, the old one is kept, so every item has a value history and the collection shows how its worth has moved.',
      'When you own more than one of something, the spares count toward a trade list, so you can see what you have to trade or sell.',
      'Values stay private if you want: a shared or public collection can hide them from everyone but you.',
    ],
  },
  {
    slug: 'collection-wish-list',
    title: 'How to keep a wish list of the pieces you want',
    summary: 'Track the items you are still hunting for and rank them by how much you want them.',
    paragraphs: [
      'Mark an item Wish list instead of Owned, and it sits in the same collection as everything you already have, so you can see the gaps at a glance.',
      'Drag wish list items into order to rank them, most wanted first. When you find one, switch it to Owned and it moves into your collection.',
      'Share the collection by link with friends or family, and they can see exactly what you are still looking for.',
    ],
  },
  {
    slug: 'share-your-collection',
    title: 'How to share a collection online',
    summary: 'Keep a collection private, share it by link, or list it publicly for other collectors.',
    paragraphs: [
      'Every collection starts private. In its settings you can switch it to Shared by link, so anyone with the link can view it, or to Public, which also lists it on the Browse page.',
      'People you share with see the items, photos and wish list, never your account details, and they cannot change anything. You choose whether they see values.',
      'You can switch a collection back to private at any time, and its link stops working.',
    ],
  },
  {
    slug: 'import-export-spreadsheet',
    title: 'How to move a collection to or from a spreadsheet',
    summary: 'Import items from a CSV file, export any collection, or download all of your data.',
    paragraphs: [
      'Already keep your collection in a spreadsheet? Save it as a CSV file and import it into a collection. Each column can map to a built-in field or one of your own fields, and photo links from Collectible Catalog come along.',
      'Export any collection to CSV at any time, with every field and photo link, to open in Excel, Google Sheets or Numbers.',
      'Download my data on your account page saves everything in your account in one file, including value history.',
    ],
  },
  {
    slug: 'fill-items-from-a-catalog',
    title: 'How to fill in items from a catalog',
    summary: 'Add items with their names, details and photos already filled in from a public catalog.',
    paragraphs: [
      'Some kinds of collectible have a built-in lookup catalog. Search it from a collection, pick the pieces you have, and they are added with their details and photo filled in.',
      'Monster High dolls are available now, with character, generation, series, set, year and model code for each release, credited to its source.',
      'Lookups are free on every plan, and items you add from one are still yours to edit.',
      'Missing a catalog for what you collect? Press Suggest a lookup in the Fill from a lookup window to tell the developer which one you would like.',
    ],
  },
  {
    slug: 'use-with-ai-assistant',
    title: 'How to manage your collection from an AI assistant',
    summary: 'Connect Claude, ChatGPT or another assistant and add or find items by asking.',
    paragraphs: [
      'Collectible Catalog works as a connector for AI assistants such as Claude and ChatGPT, through its MCP server. Your account page shows the steps for each one.',
      'Once connected, ask your assistant to add an item, give it a photo from a link, mark something as found, look up what is on your wish list or total up what a collection is worth.',
      'The assistant signs in as you and can only reach your own collections, so it needs a free account. A collection kept on a device without an account is reachable once you sign in there and move it into your account.',
    ],
  },
  {
    slug: 'use-without-an-account',
    title: 'Can I use Collectible Catalog without an account?',
    summary: 'Start a collection right away, keep it on your device, back it up, and move it into an account later.',
    paragraphs: [
      'Yes. Open the app or website and start a collection. Without an account it is kept on that device only: in the browser on the web, or in the app on Android. The free plan limits apply: one collection of up to 5,000 items and 10 photos.',
      'Everything works the same, including values, value history, the wish list, lookups and CSV files. Sharing a collection and AI assistants need an account, because both reach the collection from somewhere else.',
      'Clearing the browser or app data deletes a collection kept on the device, so download a backup from the collections or settings page now and then. Restoring a backup brings back its collections, photos included.',
      'When you make a free account or sign in on that device, Collectible Catalog offers to move the collection into your account, where it is kept safe and reachable from your other devices.',
    ],
  },
  {
    slug: 'free-and-pro',
    title: 'Is Collectible Catalog free?',
    summary: 'What the free plan covers and what Pro adds.',
    paragraphs: [
      'Yes. The free plan covers one collection of up to 5,000 items with values, value history, a ranked wish list, sharing, lookups, CSV import and export, backups and AI assistants. You can even use it without an account, kept on your device.',
      'Pro is $4 a month or $36 a year. It adds up to 100 collections, 1,000 uploaded photos, up to 10 photos per item, sharper photos and a theme of its own for each collection.',
      'If you stop paying, nothing is deleted. You keep everything you have and can view it all, and only adding more past the free limits is paused.',
    ],
  },
];

export function findHelpArticle(slug: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((article) => article.slug === slug);
}
