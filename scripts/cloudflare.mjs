import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { portablePage } from './portable.mjs';

const site = new URL('../site/', import.meta.url);
const page = await portablePage();
if (page.length > 25 * 1024 * 1024) throw new Error('Cloudflare Pages file limit exceeded.');

// Pages publishes the entire directory. Refuse stray files, including private scores.
await mkdir(site, { recursive: true });
for (const entry of await readdir(site, { withFileTypes: true })) {
  if (entry.name !== 'index.html' || !entry.isFile())
    throw new Error('Unexpected entry in site/: ' + entry.name);
}
await writeFile(new URL('index.html', site), page);
console.log('Cloudflare Pages: site/index.html (' + page.length + ' bytes)');
