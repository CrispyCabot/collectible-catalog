import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(appDir, 'dist');
const ssrDir = join(appDir, 'dist-ssr');

const siteUrl = process.env.SITE_URL;
if (!siteUrl) throw new Error('SITE_URL is required, such as https://collectible-catalog.chrisbridewell.dev');
const apiUrl = process.env.VITE_API_URL?.replace(/\/$/, '');
if (!apiUrl) throw new Error('VITE_API_URL is required, such as https://api.collectible-catalog.chrisbridewell.dev');
const indexed = process.env.SITE_INDEXED === 'true';

const { buildSite } = await import(pathToFileURL(join(ssrDir, 'entry.js')).href);
const shell = await readFile(join(dist, 'index.html'), 'utf8');

for (const file of buildSite(shell, siteUrl, apiUrl, indexed)) {
  const target = join(dist, file.path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, file.contents);
  console.log(`Wrote ${file.path}`);
}
await rm(ssrDir, { recursive: true });
