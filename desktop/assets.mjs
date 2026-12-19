import { readFile, readdir, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';

const dist = new URL('../dist/', import.meta.url);
const build = new URL('../.local/native/', import.meta.url);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
};
const notices = await readFile(new URL('THIRD-PARTY-NOTICES.txt', dist), 'utf8');
const sdk = await Promise.all(
  ['LICENSE.txt', 'NOTICE.txt'].map((file) => readFile(new URL('sdk/' + file, build), 'utf8')),
);
await writeFile(
  new URL('THIRD-PARTY-NOTICES.txt', build),
  [notices, 'Microsoft WebView2 SDK', ...sdk].join('\n\n'),
);
const resources = ['1 ICON "../../desktop/Douczki.ico"'];
const catalog = [];
for (const entry of (await readdir(dist, { recursive: true })).sort()) {
  const name = entry.replaceAll('\\', '/');
  if (
    !/^(?:index\.html|logo\.svg|THIRD-PARTY-NOTICES\.txt|assets\/[\w.-]+\.(?:css|js|woff2?)|piano\/[CG][2-6]\.mp3)$/.test(
      name,
    )
  )
    continue;
  const id = 100 + catalog.length;
  const path = name === 'THIRD-PARTY-NOTICES.txt' ? name : '../../dist/' + name;
  resources.push(id + ' RCDATA "' + path + '"');
  catalog.push('{L"/' + name + '",L"' + types[extname(name)] + '",' + id + '},');
}
if (
  !catalog.some((line) => line.includes('/index.html')) ||
  catalog.filter((line) => line.includes('audio/mpeg')).length !== 9
)
  throw new Error('Incomplete web build.');
await writeFile(new URL('resources.rc', build), resources.join('\n') + '\n');
await writeFile(new URL('catalog.h', build), catalog.join('\n') + '\n');
